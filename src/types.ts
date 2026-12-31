export type AppScreen =
  | 'welcome'
  | 'auth'
  | 'dashboard'
  | 'reader'
  | 'notes'
  | 'tutor'
  | 'visual'
  | 'isl'
  | 'quiz'
  | 'progress'
  | 'upload'
  | 'settings';

export type MasteryLevel = 'new' | 'needs_relearning' | 'revision_recommended' | 'mastered';

export interface NotificationPrefs {
  studyReminders: boolean;
  quizFeedback: boolean;
  weeklyDigest: boolean;
}

export interface MasteryThresholds {
  mastered: number;
  revision: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  language: string;
  theme: 'light' | 'dark';
  highContrast: boolean;
  fontSize: number;
  notifications: NotificationPrefs;
  masteryThresholds: MasteryThresholds;
  createdAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  name: string;
  description: string;
  accent: 'purple' | 'indigo' | 'emerald' | 'sky';
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  id: string;
  userId: string;
  subjectId: string;
  title: string;
  status: 'not_started' | 'in_progress' | 'completed';
  lastMode: 'notes' | 'reader' | 'tutor' | 'visual' | 'quiz' | 'isl';
  readingPage: number;
  readingProgress: number;
  studyMinutes: number;
  bestQuizScore: number | null;
  latestQuizScore: number | null;
  quizAttemptsCount: number;
  revisionAttempts: number;
  masteryLevel: MasteryLevel;
  progressPercent: number;
  notesCount: number;
  islLessonId: string | null;
  isDemoSeed?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface DocumentHighlight {
  id: string;
  pageIndex: number;
  text: string;
  note: string;
  color: 'lavender' | 'amber' | 'mint';
  createdAt: string;
}

export interface StudyDocument {
  id: string;
  userId: string;
  subjectId: string;
  topicId: string | null;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  pages: string[];
  extractedText: string;
  highlights: DocumentHighlight[];
  readingPage: number;
  sourceKind: 'upload' | 'starter';
  uploadedAt: string;
  updatedAt: string;
}

export interface NoteDefinition {
  term: string;
  definition: string;
  origin: 'source' | 'ai_explanation';
}

export interface NoteConcept {
  heading: string;
  explanation: string;
  origin: 'source' | 'ai_explanation';
}

export interface NoteStep {
  step: number;
  title: string;
  detail: string;
  origin: 'source' | 'ai_explanation';
}

export interface NoteExample {
  title: string;
  explanation: string;
  origin: 'source' | 'ai_explanation';
}

export interface NotePracticeQuestion {
  question: string;
  hint: string;
}

export interface StructuredNote {
  id: string;
  userId: string;
  subjectId: string;
  topicId: string;
  sourceDocumentId: string | null;
  title: string;
  introduction: string;
  definitions: NoteDefinition[];
  importantConcepts: NoteConcept[];
  stepByStep: NoteStep[];
  examples: NoteExample[];
  keyPoints: string[];
  importantTerms: string[];
  summary: string;
  practiceQuestions: NotePracticeQuestion[];
  sourceNotice: string;
  createdAt: string;
  updatedAt: string;
}

export interface TutorVisualStep {
  step: number;
  title: string;
  detail: string;
}

export interface TutorTable {
  headers: string[];
  rows: string[][];
}

export interface TutorMessage {
  id: string;
  userId: string;
  subjectId: string | null;
  topicId: string | null;
  topicLabel: string;
  role: 'user' | 'assistant';
  mode: 'text_visual' | 'isl';
  content: string;
  visualSteps?: TutorVisualStep[];
  diagramTable?: TutorTable | null;
  keyTakeaway?: string;
  islLessonId?: string | null;
  createdAt: string;
}

export interface VisualComponentLabel {
  label: string;
  role: string;
  xPercent: number;
  yPercent: number;
}

export interface VisualExplanation {
  id: string;
  userId: string;
  subjectId: string | null;
  topicId: string | null;
  title: string;
  mimeType: string;
  imageUrl: string;
  summary: string;
  components: VisualComponentLabel[];
  steps: { step: number; title: string; detail: string }[];
  examples: string[];
  islLessonId: string | null;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  userId: string;
  subjectId: string;
  topicId: string;
  title: string;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  subjectId: string;
  topicId: string;
  topicTitle: string;
  subjectName: string;
  answers: number[];
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  masteryLevel: MasteryLevel;
  isDemoSeed?: boolean;
  submittedAt: string;
}

export interface StudySession {
  id: string;
  userId: string;
  subjectId: string | null;
  topicId: string | null;
  activity: 'reader' | 'notes' | 'tutor' | 'visual' | 'isl' | 'quiz';
  durationMinutes: number;
  startedAt: string;
}

export interface ISLSegment {
  id: string;
  timestampLabel: string;
  durationSec: number;
  signGloss: string;
  captionText: string;
  visualCue: string;
}

export interface ISLLesson {
  id: string;
  title: string;
  subjectTag: string;
  category: 'foundations' | 'stem' | 'everyday';
  durationLabel: string;
  thumbnailUrl: string;
  sourceOrg: string;
  sourceReferenceUrl: string;
  videoUrl: string | null;
  verified: boolean;
  availabilityNote: string;
  summary: string;
  keyVocabulary: { word: string; visualNote: string }[];
  segments: ISLSegment[];
}

export interface SubjectProgressRow {
  subjectId: string;
  subjectName: string;
  accent: Subject['accent'];
  topicsCount: number;
  completedCount: number;
  progressPercent: number;
  avgQuizScore: number | null;
  studyMinutes: number;
}

export interface ProgressSummary {
  totalStudySessions: number;
  totalStudyMinutes: number;
  topicsCompleted: number;
  topicsRemaining: number;
  overallProgressPercent: number;
  subjectProgress: SubjectProgressRow[];
  quizHistory: QuizAttempt[];
  masteredTopics: { topicId: string; title: string; subjectName: string; score: number | null }[];
  needsRevisionTopics: { topicId: string; title: string; subjectName: string; score: number | null }[];
  needsRelearningTopics: { topicId: string; title: string; subjectName: string; score: number | null }[];
  recentlyCompletedTopics: { topicId: string; title: string; subjectName: string; completedAt: string | null; score: number | null }[];
  masteryThresholds: MasteryThresholds;
}

export interface BootstrapResponse {
  user: UserProfile;
  subjects: Subject[];
  topics: Topic[];
  documents: StudyDocument[];
  notes: StructuredNote[];
  tutorMessages: TutorMessage[];
  visualExplanations: VisualExplanation[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  progress: ProgressSummary;
  aiConfigured: boolean;
  islLessons: ISLLesson[];
}
