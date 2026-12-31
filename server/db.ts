import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ISLLesson,
  MasteryLevel,
  MasteryThresholds,
  ProgressSummary,
  Quiz,
  QuizAttempt,
  StructuredNote,
  StudyDocument,
  StudySession,
  Subject,
  Topic,
  TutorMessage,
  UserProfile,
  VisualExplanation,
} from '../src/types.js';
import { INITIAL_ISL_LESSONS } from './islLibrary.js';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface StoredSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  subjects: Subject[];
  topics: Topic[];
  documents: StudyDocument[];
  notes: StructuredNote[];
  tutorMessages: TutorMessage[];
  visualExplanations: VisualExplanation[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  studySessions: StudySession[];
  islLessons: ISLLesson[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'koko-db.json');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    sessions: [],
    subjects: [],
    topics: [],
    documents: [],
    notes: [],
    tutorMessages: [],
    visualExplanations: [],
    quizzes: [],
    quizAttempts: [],
    studySessions: [],
    islLessons: INITIAL_ISL_LESSONS,
  };
}

let cachedDb: DatabaseSchema | null = null;

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = emptyDb();
    cachedDb = initial;
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    cachedDb = {
      users: parsed.users ?? [],
      sessions: parsed.sessions ?? [],
      subjects: parsed.subjects ?? [],
      topics: parsed.topics ?? [],
      documents: parsed.documents ?? [],
      notes: parsed.notes ?? [],
      tutorMessages: parsed.tutorMessages ?? [],
      visualExplanations: parsed.visualExplanations ?? [],
      quizzes: parsed.quizzes ?? [],
      quizAttempts: parsed.quizAttempts ?? [],
      studySessions: parsed.studySessions ?? [],
      islLessons: parsed.islLessons && parsed.islLessons.length > 0 ? parsed.islLessons : INITIAL_ISL_LESSONS,
    };
    return cachedDb;
  } catch {
    const fallback = emptyDb();
    cachedDb = fallback;
    saveDb(fallback);
    return fallback;
  }
}

export function saveDb(db: DatabaseSchema): void {
  ensureDirs();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashPassword(password, storedSalt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ph, passwordSalt: _ps, ...profile } = user;
  return profile;
}

export function computeMastery(scorePercent: number | null, thresholds: MasteryThresholds): MasteryLevel {
  if (scorePercent === null || Number.isNaN(scorePercent)) return 'new';
  if (scorePercent >= thresholds.mastered) return 'mastered';
  if (scorePercent >= thresholds.revision) return 'revision_recommended';
  return 'needs_relearning';
}

export function recalculateTopicProgress(topic: Topic, db: DatabaseSchema, thresholds: MasteryThresholds): Topic {
  const topicNotes = db.notes.filter((n) => n.userId === topic.userId && n.topicId === topic.id);
  const topicAttempts = db.quizAttempts
    .filter((a) => a.userId === topic.userId && a.topicId === topic.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  topic.notesCount = topicNotes.length;
  topic.quizAttemptsCount = topicAttempts.length;

  if (topicAttempts.length > 0) {
    topic.latestQuizScore = topicAttempts[0].scorePercent;
    topic.bestQuizScore = Math.max(...topicAttempts.map((a) => a.scorePercent));
    topic.revisionAttempts = Math.max(0, topicAttempts.length - 1);
    topic.masteryLevel = computeMastery(topic.bestQuizScore, thresholds);
  } else {
    topic.latestQuizScore = null;
    topic.bestQuizScore = null;
    topic.revisionAttempts = 0;
    topic.masteryLevel = 'new';
  }

  // Weighted honest progress formula:
  // - 35% reading progress / study engagement
  // - 15% structured notes generated/saved
  // - 50% quiz mastery score
  const studyScore = Math.min(100, Math.round(topic.readingProgress * 0.7 + Math.min(30, topic.studyMinutes * 2)));
  const notesScore = topicNotes.length > 0 ? 100 : 0;
  const quizScore = topic.bestQuizScore ?? 0;

  let combined = Math.round(studyScore * 0.35 + notesScore * 0.15 + quizScore * 0.5);
  if (topicAttempts.length === 0) {
    combined = Math.min(60, Math.round(studyScore * 0.55 + notesScore * 0.25));
  }
  topic.progressPercent = Math.max(0, Math.min(100, combined));

  if (topic.bestQuizScore !== null && topic.bestQuizScore >= thresholds.revision) {
    topic.status = 'completed';
    if (!topic.completedAt) {
      topic.completedAt = topicAttempts[0].submittedAt;
    }
  } else if (topic.progressPercent > 0 || topic.studyMinutes > 0 || topicNotes.length > 0) {
    topic.status = 'in_progress';
  }

  return topic;
}

export function buildProgressSummary(user: StoredUser, db: DatabaseSchema): ProgressSummary {
  const thresholds = user.masteryThresholds;
  const subjects = db.subjects.filter((s) => s.userId === user.id);
  const topics = db.topics
    .filter((t) => t.userId === user.id)
    .map((t) => recalculateTopicProgress(t, db, thresholds));
  const sessions = db.studySessions.filter((s) => s.userId === user.id);
  const attempts = db.quizAttempts
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const subjectProgress = subjects.map((subject) => {
    const subTopics = topics.filter((t) => t.subjectId === subject.id);
    const completedCount = subTopics.filter((t) => t.status === 'completed').length;
    const progressPercent =
      subTopics.length > 0
        ? Math.round(subTopics.reduce((sum, t) => sum + t.progressPercent, 0) / subTopics.length)
        : 0;
    const scored = subTopics.filter((t) => t.bestQuizScore !== null);
    const avgQuizScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, t) => sum + (t.bestQuizScore ?? 0), 0) / scored.length)
        : null;
    const studyMinutes = subTopics.reduce((sum, t) => sum + t.studyMinutes, 0);

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      accent: subject.accent,
      topicsCount: subTopics.length,
      completedCount,
      progressPercent,
      avgQuizScore,
      studyMinutes,
    };
  });

  const topicsCompleted = topics.filter((t) => t.status === 'completed').length;
  const topicsRemaining = Math.max(0, topics.length - topicsCompleted);
  const totalStudyMinutes =
    sessions.reduce((sum, s) => sum + s.durationMinutes, 0) ||
    topics.reduce((sum, t) => sum + t.studyMinutes, 0);
  const overallProgressPercent =
    topics.length > 0
      ? Math.round(topics.reduce((sum, t) => sum + t.progressPercent, 0) / topics.length)
      : 0;

  return {
    totalStudySessions: sessions.length,
    totalStudyMinutes,
    topicsCompleted,
    topicsRemaining,
    overallProgressPercent,
    subjectProgress,
    quizHistory: attempts,
    masteredTopics: topics
      .filter((t) => t.masteryLevel === 'mastered')
      .map((t) => ({
        topicId: t.id,
        title: t.title,
        subjectName: subjectMap.get(t.subjectId)?.name ?? 'General',
        score: t.bestQuizScore,
      })),
    needsRevisionTopics: topics
      .filter((t) => t.masteryLevel === 'revision_recommended')
      .map((t) => ({
        topicId: t.id,
        title: t.title,
        subjectName: subjectMap.get(t.subjectId)?.name ?? 'General',
        score: t.bestQuizScore,
      })),
    needsRelearningTopics: topics
      .filter((t) => t.masteryLevel === 'needs_relearning')
      .map((t) => ({
        topicId: t.id,
        title: t.title,
        subjectName: subjectMap.get(t.subjectId)?.name ?? 'General',
        score: t.bestQuizScore,
      })),
    recentlyCompletedTopics: topics
      .filter((t) => t.status === 'completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
      .map((t) => ({
        topicId: t.id,
        title: t.title,
        subjectName: subjectMap.get(t.subjectId)?.name ?? 'General',
        completedAt: t.completedAt,
        score: t.bestQuizScore,
      })),
    masteryThresholds: thresholds,
  };
}

/**
 * Seeds a clean, welcoming starter workspace for each newly registered student
 * so all screens (Continue Learning, Completed Learning, Smart Reader, Notes,
 * Visual Learning, ISL Library) are immediately usable and clearly labeled.
 */
export function seedStarterWorkspace(userId: string, db: DatabaseSchema): void {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString();
  const yesterday = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();

  const dsId = newId('sub');
  const mathId = newId('sub');
  const bioId = newId('sub');
  const sciId = newId('sub');

  const subjects: Subject[] = [
    {
      id: dsId,
      userId,
      name: 'Data Structures',
      description: 'Visual foundations of arrays, lists, stacks, and problem solving.',
      accent: 'purple',
      createdAt: earlier,
      updatedAt: now,
    },
    {
      id: mathId,
      userId,
      name: 'Mathematics',
      description: 'Step-by-step algebra, equations, and visual number reasoning.',
      accent: 'indigo',
      createdAt: earlier,
      updatedAt: now,
    },
    {
      id: bioId,
      userId,
      name: 'Biology',
      description: 'Living systems, plant cells, and clearly labelled diagrams.',
      accent: 'emerald',
      createdAt: earlier,
      updatedAt: yesterday,
    },
    {
      id: sciId,
      userId,
      name: 'Science',
      description: 'Matter, energy transformations, and everyday scientific phenomena.',
      accent: 'sky',
      createdAt: earlier,
      updatedAt: yesterday,
    },
  ];

  const arraysTopicId = newId('top');
  const algebraTopicId = newId('top');
  const bioTopicId = newId('top');
  const sciTopicId = newId('top');

  const topics: Topic[] = [
    {
      id: arraysTopicId,
      userId,
      subjectId: dsId,
      title: 'Arrays',
      status: 'in_progress',
      lastMode: 'reader',
      readingPage: 1,
      readingProgress: 45,
      studyMinutes: 14,
      bestQuizScore: null,
      latestQuizScore: null,
      quizAttemptsCount: 0,
      revisionAttempts: 0,
      masteryLevel: 'new',
      progressPercent: 30,
      notesCount: 1,
      islLessonId: 'isl-dsa-arrays',
      isDemoSeed: true,
      createdAt: earlier,
      updatedAt: now,
      completedAt: null,
    },
    {
      id: algebraTopicId,
      userId,
      subjectId: mathId,
      title: 'Algebra — Quadratic Equations',
      status: 'in_progress',
      lastMode: 'notes',
      readingPage: 2,
      readingProgress: 80,
      studyMinutes: 26,
      bestQuizScore: 75,
      latestQuizScore: 75,
      quizAttemptsCount: 1,
      revisionAttempts: 0,
      masteryLevel: 'revision_recommended',
      progressPercent: 75,
      notesCount: 1,
      islLessonId: 'isl-math-algebra',
      isDemoSeed: true,
      createdAt: earlier,
      updatedAt: yesterday,
      completedAt: null,
    },
    {
      id: bioTopicId,
      userId,
      subjectId: bioId,
      title: 'Plant Cell Structure',
      status: 'completed',
      lastMode: 'visual',
      readingPage: 2,
      readingProgress: 100,
      studyMinutes: 30,
      bestQuizScore: 90,
      latestQuizScore: 90,
      quizAttemptsCount: 1,
      revisionAttempts: 0,
      masteryLevel: 'mastered',
      progressPercent: 95,
      notesCount: 0,
      islLessonId: 'isl-biology-cells',
      isDemoSeed: true,
      createdAt: earlier,
      updatedAt: yesterday,
      completedAt: yesterday,
    },
    {
      id: sciTopicId,
      userId,
      subjectId: sciId,
      title: 'States of Matter',
      status: 'completed',
      lastMode: 'reader',
      readingPage: 2,
      readingProgress: 100,
      studyMinutes: 22,
      bestQuizScore: 80,
      latestQuizScore: 80,
      quizAttemptsCount: 1,
      revisionAttempts: 0,
      masteryLevel: 'mastered',
      progressPercent: 90,
      notesCount: 0,
      islLessonId: null,
      isDemoSeed: true,
      createdAt: earlier,
      updatedAt: yesterday,
      completedAt: yesterday,
    },
  ];

  const arraysDocPages = [
    `Chapter 1: What Is an Array?\n\nAn array is one of the most fundamental data structures in computer science. It stores a collection of elements of the same data type inside contiguous (side-by-side) memory locations.\n\nThink of an array like a neat row of numbered study lockers. Every locker is the exact same size, and because they sit directly beside each other, you can jump to any locker immediately if you know its number.\n\nKey Property: Fixed-size arrays allocate memory once when created. Dynamic arrays (like JavaScript arrays or Python lists) automatically resize by copying elements to a larger block when needed.`,
    `Chapter 2: Zero-Based Indexing\n\nIn almost every modern programming language, counting inside an array starts at index 0 rather than 1.\n\nSuppose we store five quiz scores: [72, 85, 90, 68, 95].\n• Index 0 stores 72 (first item)\n• Index 1 stores 85 (second item)\n• Index 2 stores 90 (third item)\n• Index 3 stores 68 (fourth item)\n• Index 4 stores 95 (last item)\n\nFormula for Memory Address:\naddress(i) = base_address + i × element_size\n\nThis simple multiplication explains why reading arr[i] takes constant time O(1), no matter how large the array grows.`,
    `Chapter 3: Common Operations & Time Complexity\n\n1. Access by index (arr[i]): O(1) — Instant jump.\n2. Update value (arr[i] = x): O(1) — Direct overwrite.\n3. Linear search (find value): O(n) — Check slots one by one.\n4. Insert or delete at end: O(1) amortized.\n5. Insert or delete in the middle: O(n) — Later elements must shift to preserve contiguous order.\n\nSummary Tip: Choose an array when you frequently read items by position and rarely insert inside the middle.`,
  ];

  const algebraDocPages = [
    `Quadratic Equations: Visual Guide\n\nA quadratic equation has the standard form:\nax² + bx + c = 0   (where a ≠ 0)\n\nThe variable x is raised to the power of 2, so the graph forms a smooth U-shaped curve called a parabola.\n\nWhere the curve crosses the horizontal x-axis are the solutions (called roots).`,
    `Solving by Factoring & Quadratic Formula\n\nMethod 1 — Factoring:\nExample: x² - 5x + 6 = 0\nFind two numbers that multiply to +6 and add to -5 → (-2 and -3).\n(x - 2)(x - 3) = 0 → x = 2 or x = 3.\n\nMethod 2 — The Quadratic Formula:\nx = (-b ± √(b² - 4ac)) / (2a)\n\nThe discriminant (b² - 4ac) tells us visually how many times the parabola touches the x-axis:\n• Positive (> 0): 2 real roots\n• Zero (= 0): 1 real root\n• Negative (< 0): 0 real roots (no x-axis crossing).`,
  ];

  const bioDocPages = [
    `Plant Cell Structure — Starter Reading\n\nPlant cells are eukaryotic cells with a rigid outer cell wall made of cellulose. This sturdy boundary keeps plants standing upright without needing a skeleton.\n\nInside the cell wall sits the plasma membrane, which carefully controls what enters and exits the cell.`,
    `Major Organelles Inside a Plant Cell\n\n• Nucleus: Holds DNA instructions and controls cell growth.\n• Chloroplasts: Capture sunlight energy to produce sugars via photosynthesis.\n• Mitochondria: Convert sugar into usable ATP energy for the cell.\n• Central Vacuole: Stores water and dissolved nutrients while maintaining turgor pressure.`,
  ];

  const documents: StudyDocument[] = [
    {
      id: newId('doc'),
      userId,
      subjectId: dsId,
      topicId: arraysTopicId,
      title: 'Arrays — Visual Starter Guide',
      fileName: 'arrays-starter-guide.txt',
      mimeType: 'text/plain',
      sizeBytes: arraysDocPages.join('\n\n').length,
      pageCount: arraysDocPages.length,
      pages: arraysDocPages,
      extractedText: arraysDocPages.join('\n\n'),
      highlights: [
        {
          id: newId('hl'),
          pageIndex: 0,
          text: 'stores a collection of elements of the same data type inside contiguous (side-by-side) memory locations',
          note: 'Core definition to remember for quizzes.',
          color: 'lavender',
          createdAt: now,
        },
      ],
      readingPage: 0,
      sourceKind: 'starter',
      uploadedAt: earlier,
      updatedAt: now,
    },
    {
      id: newId('doc'),
      userId,
      subjectId: mathId,
      topicId: algebraTopicId,
      title: 'Quadratic Equations — Visual Guide',
      fileName: 'quadratic-equations-guide.txt',
      mimeType: 'text/plain',
      sizeBytes: algebraDocPages.join('\n\n').length,
      pageCount: algebraDocPages.length,
      pages: algebraDocPages,
      extractedText: algebraDocPages.join('\n\n'),
      highlights: [],
      readingPage: 1,
      sourceKind: 'starter',
      uploadedAt: earlier,
      updatedAt: yesterday,
    },
    {
      id: newId('doc'),
      userId,
      subjectId: bioId,
      topicId: bioTopicId,
      title: 'Plant Cell Structure — Reading Notes',
      fileName: 'plant-cell-structure.txt',
      mimeType: 'text/plain',
      sizeBytes: bioDocPages.join('\n\n').length,
      pageCount: bioDocPages.length,
      pages: bioDocPages,
      extractedText: bioDocPages.join('\n\n'),
      highlights: [],
      readingPage: 1,
      sourceKind: 'starter',
      uploadedAt: earlier,
      updatedAt: yesterday,
    },
  ];

  const notes: StructuredNote[] = [
    {
      id: newId('note'),
      userId,
      subjectId: dsId,
      topicId: arraysTopicId,
      sourceDocumentId: documents[0].id,
      title: 'Arrays: Memory, Indexing & Speed',
      introduction:
        'An array keeps items of the same type lined up directly next to each other in memory so any position can be reached immediately using its index.',
      definitions: [
        {
          term: 'Array',
          definition: 'A fixed or resizable sequence of same-type elements stored in contiguous memory locations.',
          origin: 'source',
        },
        {
          term: 'Index',
          definition: 'A zero-based integer position label (0, 1, 2, …) pointing to each stored item.',
          origin: 'source',
        },
        {
          term: 'O(1) Constant Time',
          definition: 'An operation whose speed stays instant regardless of how many items are in the array.',
          origin: 'ai_explanation',
        },
      ],
      importantConcepts: [
        {
          heading: 'Contiguous Memory Layout',
          explanation: 'Because every element sits directly beside the next, the computer jumps directly to address(i) = base + i × size.',
          origin: 'source',
        },
        {
          heading: 'Middle Shift Trade-off',
          explanation: 'Inserting or deleting in the middle pushes neighboring items left or right, taking O(n) steps.',
          origin: 'source',
        },
      ],
      stepByStep: [
        { step: 1, title: 'Reserve a row of equal slots', detail: 'Each slot matches the size of the data type.', origin: 'source' },
        { step: 2, title: 'Label slots starting at 0', detail: 'First item lives at index 0; last lives at length - 1.', origin: 'source' },
        { step: 3, title: 'Jump directly when reading', detail: 'Use arr[i] for direct O(1) lookup without scanning.', origin: 'source' },
      ],
      examples: [
        {
          title: 'Five Quiz Scores',
          explanation: 'In [72, 85, 90, 68, 95], index 2 gives 90 immediately.',
          origin: 'source',
        },
      ],
      keyPoints: [
        'Elements live side by side in memory.',
        'Indexing starts at 0 in most languages.',
        'Direct lookup arr[i] is O(1).',
        'Middle insert/delete shifts later items and costs O(n).',
      ],
      importantTerms: ['Array', 'Contiguous Memory', 'Zero-based Index', 'O(1)', 'O(n)', 'Dynamic Array'],
      summary:
        'Use arrays whenever fast positional access matters most and items are mostly added at the end.',
      practiceQuestions: [
        { question: 'What is the index of the 4th item in a zero-based array?', hint: 'Subtract 1 from the human counting position.' },
        { question: 'Why is inserting at index 0 slower than reading index 0?', hint: 'Think about what happens to all items already sitting inside.' },
      ],
      sourceNotice: 'Starter note generated from "Arrays — Visual Starter Guide". Source items and additional explanations are clearly labelled.',
      createdAt: earlier,
      updatedAt: now,
    },
    {
      id: newId('note'),
      userId,
      subjectId: mathId,
      topicId: algebraTopicId,
      sourceDocumentId: documents[1].id,
      title: 'Quadratic Equations & Parabola Roots',
      introduction:
        'Quadratic equations have degree 2 (ax² + bx + c = 0) and graph as U-shaped parabolas whose x-axis crossings give the solutions.',
      definitions: [
        {
          term: 'Standard Form',
          definition: 'ax² + bx + c = 0 where a is not zero.',
          origin: 'source',
        },
        {
          term: 'Discriminant (b² - 4ac)',
          definition: 'The number inside the square root that reveals whether there are 2, 1, or 0 real solutions.',
          origin: 'source',
        },
      ],
      importantConcepts: [
        {
          heading: 'Visual Meaning of Roots',
          explanation: 'Roots are the exact x-values where the U-shaped parabola touches the horizontal line y = 0.',
          origin: 'ai_explanation',
        },
      ],
      stepByStep: [
        { step: 1, title: 'Write in standard form', detail: 'Move all terms to one side so the equation equals 0.', origin: 'source' },
        { step: 2, title: 'Try factoring first', detail: 'Look for two numbers that multiply to ac and add to b.', origin: 'source' },
        { step: 3, title: 'Apply quadratic formula if needed', detail: 'Compute x = (-b ± √(b² - 4ac)) / (2a).', origin: 'source' },
      ],
      examples: [
        {
          title: 'Factoring x² - 5x + 6 = 0',
          explanation: 'Factors into (x - 2)(x - 3) = 0, giving roots x = 2 and x = 3.',
          origin: 'source',
        },
      ],
      keyPoints: [
        'Always verify a ≠ 0 before applying the formula.',
        'Positive discriminant means 2 distinct real roots.',
        'Zero discriminant means 1 repeated root touching the axis.',
      ],
      importantTerms: ['Quadratic', 'Parabola', 'Roots', 'Factoring', 'Discriminant'],
      summary: 'Quadratic equations can be solved cleanly by factoring or using the quadratic formula, with the discriminant forecasting how many real roots exist.',
      practiceQuestions: [
        { question: 'How many real roots exist if b² - 4ac = 0?', hint: 'The curve kisses the x-axis at exactly one point.' },
      ],
      sourceNotice: 'Starter note generated from "Quadratic Equations — Visual Guide".',
      createdAt: yesterday,
      updatedAt: yesterday,
    },
  ];

  const visualExplanations: VisualExplanation[] = [
    {
      id: newId('vis'),
      userId,
      subjectId: bioId,
      topicId: bioTopicId,
      title: 'Plant Cell Cross-Section',
      mimeType: 'image/jpeg',
      imageUrl: '/src/assets/images/visual_cell_diagram_1798703457469.jpg',
      summary:
        'A plant cell works like a tiny self-powered studio. Its sturdy green outer wall keeps its shape, the large blue vacuole stores water, purple mitochondria make usable energy, green chloroplasts gather sunlight, and the central purple nucleus directs all cell instructions.',
      components: [
        { label: 'Cell Wall', role: 'Strong outer frame protecting the cell and giving rigid support.', xPercent: 18, yPercent: 18 },
        { label: 'Central Vacuole', role: 'Large water storage chamber that keeps the plant firm.', xPercent: 40, yPercent: 52 },
        { label: 'Nucleus', role: 'Command center holding DNA instructions for growth.', xPercent: 64, yPercent: 34 },
        { label: 'Chloroplast', role: 'Captures sunlight energy to create plant food (photosynthesis).', xPercent: 28, yPercent: 72 },
        { label: 'Mitochondria', role: 'Converts food molecules into ready-to-use ATP energy.', xPercent: 77, yPercent: 56 },
      ],
      steps: [
        { step: 1, title: 'Spot the outer border', detail: 'Find the thick green rectangular cell wall enclosing the entire diagram.' },
        { step: 2, title: 'Locate the two biggest spaces', detail: 'The large light-blue pool is the vacuole; the large round purple sphere is the nucleus.' },
        { step: 3, title: 'Identify energy makers', detail: 'Green oval packets with inner stacks are chloroplasts; purple bean shapes are mitochondria.' },
      ],
      examples: [
        'When a houseplant gets thirsty, its central vacuole loses water and the leaves droop.',
        'Leaves contain many chloroplasts so they can capture sunlight efficiently.',
      ],
      islLessonId: 'isl-biology-cells',
      createdAt: yesterday,
    },
    {
      id: newId('vis'),
      userId,
      subjectId: dsId,
      topicId: arraysTopicId,
      title: 'Contiguous Array Memory Layout',
      mimeType: 'image/jpeg',
      imageUrl: '/src/assets/images/visual_array_blocks_1798703457380.jpg',
      summary:
        'Each smooth ceramic cube represents one memory slot inside an array. Notice how all six slots sit directly adjacent along a single connected track — allowing instant jump access to any index.',
      components: [
        { label: 'Index 0', role: 'Starting anchor slot (base memory address).', xPercent: 23, yPercent: 72 },
        { label: 'Index 2', role: 'Third stored value reached in one calculation.', xPercent: 44, yPercent: 52 },
        { label: 'Index 5', role: 'Final slot at length minus one.', xPercent: 76, yPercent: 32 },
        { label: 'Contiguous Track', role: 'Unbroken adjacent memory links enabling O(1) lookup.', xPercent: 56, yPercent: 68 },
      ],
      steps: [
        { step: 1, title: 'Anchor at Index 0', detail: 'Start from the front-left white block as the base address.' },
        { step: 2, title: 'Count equal steps', detail: 'Each purple or white block occupies the exact same width.' },
        { step: 3, title: 'Jump directly', detail: 'Multiply index × block size to land straight on the target slot.' },
      ],
      examples: [
        'Storing daily temperatures for a week uses 7 adjacent slots (indices 0 to 6).',
      ],
      islLessonId: 'isl-dsa-arrays',
      createdAt: yesterday,
    },
  ];

  const quizAttempts: QuizAttempt[] = [
    {
      id: newId('qa'),
      userId,
      quizId: 'starter-quiz-algebra',
      subjectId: mathId,
      topicId: algebraTopicId,
      topicTitle: 'Algebra — Quadratic Equations',
      subjectName: 'Mathematics',
      answers: [1, 1, 0, 2],
      scorePercent: 75,
      correctCount: 3,
      totalCount: 4,
      masteryLevel: 'revision_recommended',
      isDemoSeed: true,
      submittedAt: yesterday,
    },
    {
      id: newId('qa'),
      userId,
      quizId: 'starter-quiz-bio',
      subjectId: bioId,
      topicId: bioTopicId,
      topicTitle: 'Plant Cell Structure',
      subjectName: 'Biology',
      answers: [2, 1, 0, 3],
      scorePercent: 90,
      correctCount: 9,
      totalCount: 10,
      masteryLevel: 'mastered',
      isDemoSeed: true,
      submittedAt: yesterday,
    },
    {
      id: newId('qa'),
      userId,
      quizId: 'starter-quiz-sci',
      subjectId: sciId,
      topicId: sciTopicId,
      topicTitle: 'States of Matter',
      subjectName: 'Science',
      answers: [0, 2, 1, 3],
      scorePercent: 80,
      correctCount: 4,
      totalCount: 5,
      masteryLevel: 'mastered',
      isDemoSeed: true,
      submittedAt: earlier,
    },
  ];

  const studySessions: StudySession[] = [
    { id: newId('ss'), userId, subjectId: dsId, topicId: arraysTopicId, activity: 'reader', durationMinutes: 14, startedAt: now },
    { id: newId('ss'), userId, subjectId: mathId, topicId: algebraTopicId, activity: 'notes', durationMinutes: 26, startedAt: yesterday },
    { id: newId('ss'), userId, subjectId: bioId, topicId: bioTopicId, activity: 'visual', durationMinutes: 30, startedAt: yesterday },
    { id: newId('ss'), userId, subjectId: sciId, topicId: sciTopicId, activity: 'reader', durationMinutes: 22, startedAt: earlier },
  ];

  db.subjects.push(...subjects);
  db.topics.push(...topics);
  db.documents.push(...documents);
  db.notes.push(...notes);
  db.visualExplanations.push(...visualExplanations);
  db.quizAttempts.push(...quizAttempts);
  db.studySessions.push(...studySessions);
}
