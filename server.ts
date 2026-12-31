import 'dotenv/config';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  UPLOAD_DIR,
  buildProgressSummary,
  computeMastery,
  getDb,
  hashPassword,
  newId,
  recalculateTopicProgress,
  sanitizeUser,
  saveDb,
  seedStarterWorkspace,
  verifyPassword,
  type StoredUser,
} from './server/db.js';
import {
  explainImageAI,
  extractPdfTextWithGemini,
  generateQuizAI,
  generateRecommendationAI,
  generateStructuredNotesAI,
  generateTutorReplyAI,
  isGeminiConfigured,
} from './server/gemini.js';
import type {
  DocumentHighlight,
  Quiz,
  QuizAttempt,
  StructuredNote,
  StudyDocument,
  Subject,
  Topic,
  TutorMessage,
  VisualExplanation,
} from './src/types.js';

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE = 'koko_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

interface AuthRequest extends Request {
  user?: StoredUser;
  sessionToken?: string;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || proto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  return null;
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'koko-app') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host === host) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
  }
  res.status(403).json({ error: 'Cross-site request rejected.' });
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to access your Koko workspace.' });
    return;
  }
  const db = getDb();
  const now = Date.now();
  const session = db.sessions.find((s) => s.token === token);
  if (!session || new Date(session.expiresAt).getTime() <= now) {
    if (session) {
      db.sessions = db.sessions.filter((s) => s.token !== token);
      saveDb(db);
    }
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

function splitTextIntoPages(raw: string, charsPerPage = 1600): string[] {
  const cleaned = raw.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned) return [''];
  if (cleaned.length <= charsPerPage) return [cleaned];

  const paragraphs = cleaned.split(/\n\n+/);
  const pages: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (para.length > charsPerPage) {
      if (current.trim()) {
        pages.push(current.trim());
        current = '';
      }
      for (let i = 0; i < para.length; i += charsPerPage) {
        pages.push(para.slice(i, i + charsPerPage).trim());
      }
      continue;
    }
    if ((current + '\n\n' + para).length > charsPerPage && current.trim()) {
      pages.push(current.trim());
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) pages.push(current.trim());
  return pages.length > 0 ? pages : [cleaned];
}

function isSafeMediaUrl(urlStr: string): boolean {
  if (urlStr.startsWith('/api/media/')) return true;
  if (urlStr.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sendBootstrap(req: AuthRequest, res: Response): void {
  const user = req.user!;
  const db = getDb();
  const subjects = db.subjects
    .filter((s) => s.userId === user.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const topics = db.topics
    .filter((t) => t.userId === user.id)
    .map((t) => recalculateTopicProgress(t, db, user.masteryThresholds))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const documents = db.documents
    .filter((d) => d.userId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const notes = db.notes
    .filter((n) => n.userId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const tutorMessages = db.tutorMessages
    .filter((m) => m.userId === user.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const visualExplanations = db.visualExplanations
    .filter((v) => v.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const quizzes = db.quizzes
    .filter((q) => q.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const quizAttempts = db.quizAttempts
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  res.json({
    user: sanitizeUser(user),
    subjects,
    topics,
    documents,
    notes,
    tutorMessages,
    visualExplanations,
    quizzes,
    quizAttempts,
    progress: buildProgressSummary(user, db),
    aiConfigured: isGeminiConfigured(),
    islLessons: db.islLessons,
  });
}

function handleRouteError(res: Response, err: unknown, fallback = 'Something went wrong.'): void {
  const error = err as Error & { statusCode?: number; status?: number };
  const msg = error?.message || fallback;
  const code = error?.statusCode || (msg.includes('GEMINI_API_KEY') ? 503 : error?.status === 429 ? 429 : 500);
  console.error('[Koko Server Error]', msg);
  res.status(code >= 400 && code < 600 ? code : 500).json({ error: msg });
}

const uploadDoc = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
});

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024 },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));
  app.use('/api', verifyCsrf);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: isGeminiConfigured() });
  });

  // ── AUTH ROUTES ──────────────────────────────────────────────
  app.post('/api/auth/register', (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      const db = getDb();
      if (db.users.some((u) => u.email === email)) {
        res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });
        return;
      }

      const { hash, salt } = hashPassword(password);
      const user: StoredUser = {
        id: newId('usr'),
        name,
        email,
        passwordHash: hash,
        passwordSalt: salt,
        language: 'English',
        theme: 'light',
        highContrast: false,
        fontSize: 16,
        notifications: {
          studyReminders: true,
          quizFeedback: true,
          weeklyDigest: true,
        },
        masteryThresholds: {
          mastered: 80,
          revision: 50,
        },
        createdAt: new Date().toISOString(),
      };

      db.users.push(user);
      seedStarterWorkspace(user.id, db);

      const token = crypto.randomBytes(32).toString('hex');
      db.sessions.push({
        token,
        userId: user.id,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
      saveDb(db);

      setSessionCookie(req, res, token);
      res.status(201).json({ user: sanitizeUser(user), token });
    } catch (err) {
      handleRouteError(res, err, 'Could not create account.');
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        res.status(400).json({ error: 'Please enter both email and password.' });
        return;
      }

      const db = getDb();
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }

      const token = crypto.randomBytes(32).toString('hex');
      db.sessions.push({
        token,
        userId: user.id,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
      saveDb(db);

      setSessionCookie(req, res, token);
      res.json({ user: sanitizeUser(user), token });
    } catch (err) {
      handleRouteError(res, err, 'Could not log in.');
    }
  });

  app.post('/api/auth/logout', (req: AuthRequest, res) => {
    const token = extractToken(req);
    if (token) {
      const db = getDb();
      db.sessions = db.sessions.filter((s) => s.token !== token);
      saveDb(db);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', requireAuth, (req: AuthRequest, res) => {
    sendBootstrap(req, res);
  });

  // ── SETTINGS & PROFILE ───────────────────────────────────────
  app.patch('/api/settings', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = db.users.find((u) => u.id === req.user!.id);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const { name, language, theme, highContrast, fontSize, notifications, masteryThresholds } = req.body ?? {};
      if (typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 80) {
        user.name = name.trim();
      }
      if (typeof language === 'string' && ['English', 'Hindi', 'Tamil', 'Telugu', 'Marathi', 'Bengali'].includes(language)) {
        user.language = language;
      }
      if (theme === 'light' || theme === 'dark') {
        user.theme = theme;
      }
      if (typeof highContrast === 'boolean') {
        user.highContrast = highContrast;
      }
      if (typeof fontSize === 'number' && fontSize >= 14 && fontSize <= 24) {
        user.fontSize = Math.round(fontSize);
      }
      if (notifications && typeof notifications === 'object') {
        if (typeof notifications.studyReminders === 'boolean') user.notifications.studyReminders = notifications.studyReminders;
        if (typeof notifications.quizFeedback === 'boolean') user.notifications.quizFeedback = notifications.quizFeedback;
        if (typeof notifications.weeklyDigest === 'boolean') user.notifications.weeklyDigest = notifications.weeklyDigest;
      }
      if (masteryThresholds && typeof masteryThresholds === 'object') {
        const mastered = Number(masteryThresholds.mastered);
        const revision = Number(masteryThresholds.revision);
        if (Number.isFinite(mastered) && Number.isFinite(revision) && mastered >= 60 && mastered <= 100 && revision >= 30 && revision < mastered) {
          user.masteryThresholds = { mastered: Math.round(mastered), revision: Math.round(revision) };
        }
      }

      saveDb(db);
      res.json({
        user: sanitizeUser(user),
        progress: buildProgressSummary(user, db),
      });
    } catch (err) {
      handleRouteError(res, err, 'Could not update settings.');
    }
  });

  // ── SUBJECTS & TOPICS ────────────────────────────────────────
  app.post('/api/subjects', requireAuth, (req: AuthRequest, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const description = String(req.body?.description || '').trim();
      const accent = ['purple', 'indigo', 'emerald', 'sky'].includes(req.body?.accent) ? req.body.accent : 'purple';
      if (name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Subject name must be between 2 and 80 characters.' });
        return;
      }
      const db = getDb();
      const now = new Date().toISOString();
      const subject: Subject = {
        id: newId('sub'),
        userId: req.user!.id,
        name,
        description: description.slice(0, 240),
        accent,
        createdAt: now,
        updatedAt: now,
      };
      db.subjects.push(subject);
      saveDb(db);
      res.status(201).json({ subject });
    } catch (err) {
      handleRouteError(res, err, 'Could not create subject.');
    }
  });

  app.post('/api/topics', requireAuth, (req: AuthRequest, res) => {
    try {
      const subjectId = String(req.body?.subjectId || '');
      const title = String(req.body?.title || '').trim();
      const db = getDb();
      const subject = db.subjects.find((s) => s.id === subjectId && s.userId === req.user!.id);
      if (!subject) {
        res.status(404).json({ error: 'Subject not found.' });
        return;
      }
      if (title.length < 2 || title.length > 100) {
        res.status(400).json({ error: 'Topic title must be between 2 and 100 characters.' });
        return;
      }
      const now = new Date().toISOString();
      const topic: Topic = {
        id: newId('top'),
        userId: req.user!.id,
        subjectId: subject.id,
        title,
        status: 'in_progress',
        lastMode: 'notes',
        readingPage: 0,
        readingProgress: 0,
        studyMinutes: 0,
        bestQuizScore: null,
        latestQuizScore: null,
        quizAttemptsCount: 0,
        revisionAttempts: 0,
        masteryLevel: 'new',
        progressPercent: 0,
        notesCount: 0,
        islLessonId: null,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      };
      subject.updatedAt = now;
      db.topics.push(topic);
      saveDb(db);
      res.status(201).json({ topic });
    } catch (err) {
      handleRouteError(res, err, 'Could not create topic.');
    }
  });

  app.patch('/api/topics/:id/position', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const topic = db.topics.find((t) => t.id === req.params.id && t.userId === req.user!.id);
      if (!topic) {
        res.status(404).json({ error: 'Topic not found.' });
        return;
      }
      const { lastMode, readingPage, readingProgress, addMinutes, logSession } = req.body ?? {};
      const validModes = ['notes', 'reader', 'tutor', 'visual', 'quiz', 'isl'];
      if (validModes.includes(lastMode)) {
        topic.lastMode = lastMode;
      }
      if (typeof readingPage === 'number' && readingPage >= 0) {
        topic.readingPage = Math.floor(readingPage);
      }
      if (typeof readingProgress === 'number') {
        topic.readingProgress = Math.max(topic.readingProgress, Math.min(100, Math.round(readingProgress)));
      }
      const minutes = typeof addMinutes === 'number' && addMinutes > 0 ? Math.min(60, Math.round(addMinutes)) : 0;
      if (minutes > 0) {
        topic.studyMinutes += minutes;
      }
      if (logSession && minutes > 0) {
        db.studySessions.push({
          id: newId('ss'),
          userId: req.user!.id,
          subjectId: topic.subjectId,
          topicId: topic.id,
          activity: validModes.includes(lastMode) ? lastMode : topic.lastMode,
          durationMinutes: minutes,
          startedAt: new Date().toISOString(),
        });
      }
      topic.updatedAt = new Date().toISOString();
      recalculateTopicProgress(topic, db, req.user!.masteryThresholds);
      saveDb(db);
      res.json({ topic, progress: buildProgressSummary(req.user!, db) });
    } catch (err) {
      handleRouteError(res, err, 'Could not save learning position.');
    }
  });

  // ── DOCUMENTS & SMART READER ─────────────────────────────────
  app.post('/api/documents/upload', requireAuth, uploadDoc.single('file'), async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF, DOCX, TXT, or Markdown file to upload.' });
        return;
      }

      const db = getDb();
      const userId = req.user!.id;
      const now = new Date().toISOString();

      let subjectId = String(req.body?.subjectId || '').trim();
      const newSubjectName = String(req.body?.newSubjectName || '').trim();
      let topicId = String(req.body?.topicId || '').trim() || null;
      const newTopicTitle = String(req.body?.newTopicTitle || '').trim();
      const customTitle = String(req.body?.title || '').trim();

      if (newSubjectName.length >= 2) {
        const subject: Subject = {
          id: newId('sub'),
          userId,
          name: newSubjectName.slice(0, 80),
          description: 'Created from uploaded study material.',
          accent: 'purple',
          createdAt: now,
          updatedAt: now,
        };
        db.subjects.push(subject);
        subjectId = subject.id;
      } else if (!db.subjects.some((s) => s.id === subjectId && s.userId === userId)) {
        const fallback = db.subjects.find((s) => s.userId === userId);
        if (fallback) {
          subjectId = fallback.id;
        } else {
          const subject: Subject = {
            id: newId('sub'),
            userId,
            name: 'General Studies',
            description: 'Uploaded study materials.',
            accent: 'purple',
            createdAt: now,
            updatedAt: now,
          };
          db.subjects.push(subject);
          subjectId = subject.id;
        }
      }

      if (newTopicTitle.length >= 2) {
        const topic: Topic = {
          id: newId('top'),
          userId,
          subjectId,
          title: newTopicTitle.slice(0, 100),
          status: 'in_progress',
          lastMode: 'reader',
          readingPage: 0,
          readingProgress: 10,
          studyMinutes: 0,
          bestQuizScore: null,
          latestQuizScore: null,
          quizAttemptsCount: 0,
          revisionAttempts: 0,
          masteryLevel: 'new',
          progressPercent: 10,
          notesCount: 0,
          islLessonId: null,
          createdAt: now,
          updatedAt: now,
          completedAt: null,
        };
        db.topics.push(topic);
        topicId = topic.id;
      } else if (topicId && !db.topics.some((t) => t.id === topicId && t.userId === userId)) {
        topicId = null;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      const allowedExt = ['.pdf', '.txt', '.md', '.docx', '.csv'];
      if (!allowedExt.includes(ext)) {
        res.status(400).json({ error: 'Supported formats: PDF (.pdf), Word (.docx), Text (.txt), Markdown (.md).' });
        return;
      }

      let pages: string[] = [];

      if (ext === '.pdf') {
        try {
          const pdfDoc = await getDocumentProxy(new Uint8Array(file.buffer));
          const result = await extractText(pdfDoc, { mergePages: false });
          const rawPages = Array.isArray(result.text) ? result.text : [String(result.text || '')];
          pages = rawPages.map((p) => String(p).trim()).filter(Boolean);
        } catch (pdfErr) {
          console.warn('unpdf extraction fallback:', (pdfErr as Error).message);
        }
        // If PDF is scanned or had minimal text, use Gemini multimodal PDF reader when configured
        if (pages.join('').trim().length < 40 && isGeminiConfigured()) {
          try {
            const gemPages = await extractPdfTextWithGemini(file.buffer.toString('base64'));
            if (gemPages.length > 0) pages = gemPages;
          } catch (gemErr) {
            console.warn('Gemini PDF OCR fallback failed:', (gemErr as Error).message);
          }
        }
        if (pages.length === 0) {
          res.status(422).json({
            error:
              'We could not extract selectable text from this PDF. Please upload a text-based PDF, a .docx/.txt file, or verify your Gemini API key for scanned PDF reading.',
          });
          return;
        }
      } else if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        pages = splitTextIntoPages(result.value || '');
      } else {
        const text = file.buffer.toString('utf-8');
        pages = splitTextIntoPages(text);
      }

      const safeTitle =
        customTitle || path.basename(file.originalname, ext).replace(/[-_]+/g, ' ').trim() || 'Uploaded Study Material';

      const docRecord: StudyDocument = {
        id: newId('doc'),
        userId,
        subjectId,
        topicId,
        title: safeTitle.slice(0, 120),
        fileName: path.basename(file.originalname).slice(0, 140),
        mimeType: file.mimetype || 'application/octet-stream',
        sizeBytes: file.size,
        pageCount: pages.length,
        pages,
        extractedText: pages.join('\n\n'),
        highlights: [],
        readingPage: 0,
        sourceKind: 'upload',
        uploadedAt: now,
        updatedAt: now,
      };

      db.documents.push(docRecord);
      if (topicId) {
        const topic = db.topics.find((t) => t.id === topicId && t.userId === userId);
        if (topic) {
          topic.updatedAt = now;
          topic.lastMode = 'reader';
        }
      }
      saveDb(db);

      res.status(201).json({
        document: docRecord,
        subjects: db.subjects.filter((s) => s.userId === userId),
        topics: db.topics.filter((t) => t.userId === userId),
      });
    } catch (err) {
      handleRouteError(res, err, 'Could not process uploaded file.');
    }
  });

  app.patch('/api/documents/:id/position', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const doc = db.documents.find((d) => d.id === req.params.id && d.userId === req.user!.id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      const page = Math.max(0, Math.min(doc.pageCount - 1, Math.floor(Number(req.body?.readingPage || 0))));
      doc.readingPage = page;
      doc.updatedAt = new Date().toISOString();

      if (doc.topicId) {
        const topic = db.topics.find((t) => t.id === doc.topicId && t.userId === req.user!.id);
        if (topic) {
          topic.readingPage = page;
          topic.lastMode = 'reader';
          const pct = Math.round(((page + 1) / Math.max(1, doc.pageCount)) * 100);
          topic.readingProgress = Math.max(topic.readingProgress, pct);
          topic.updatedAt = doc.updatedAt;
          recalculateTopicProgress(topic, db, req.user!.masteryThresholds);
        }
      }
      saveDb(db);
      res.json({ document: doc });
    } catch (err) {
      handleRouteError(res, err, 'Could not save reading position.');
    }
  });

  app.post('/api/documents/:id/highlights', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const doc = db.documents.find((d) => d.id === req.params.id && d.userId === req.user!.id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      const text = String(req.body?.text || '').trim();
      const note = String(req.body?.note || '').trim();
      const color = ['lavender', 'amber', 'mint'].includes(req.body?.color) ? req.body.color : 'lavender';
      const pageIndex = Math.max(0, Math.min(doc.pageCount - 1, Math.floor(Number(req.body?.pageIndex || 0))));

      if (text.length < 3 || text.length > 800) {
        res.status(400).json({ error: 'Highlight text must be between 3 and 800 characters.' });
        return;
      }

      const highlight: DocumentHighlight = {
        id: newId('hl'),
        pageIndex,
        text,
        note: note.slice(0, 300),
        color,
        createdAt: new Date().toISOString(),
      };
      doc.highlights.unshift(highlight);
      doc.updatedAt = highlight.createdAt;
      saveDb(db);
      res.status(201).json({ highlight, document: doc });
    } catch (err) {
      handleRouteError(res, err, 'Could not save highlight.');
    }
  });

  app.delete('/api/documents/:id/highlights/:hlId', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const doc = db.documents.find((d) => d.id === req.params.id && d.userId === req.user!.id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    doc.highlights = doc.highlights.filter((h) => h.id !== req.params.hlId);
    saveDb(db);
    res.json({ document: doc });
  });

  app.delete('/api/documents/:id', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const before = db.documents.length;
    db.documents = db.documents.filter((d) => !(d.id === req.params.id && d.userId === req.user!.id));
    if (db.documents.length === before) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // ── NOTES MAKER ──────────────────────────────────────────────
  app.post('/api/notes/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = req.user!;
      const subjectId = String(req.body?.subjectId || '');
      const topicIdInput = String(req.body?.topicId || '').trim();
      const newTopicTitle = String(req.body?.newTopicTitle || '').trim();
      const documentId = String(req.body?.documentId || '').trim() || null;
      const customText = String(req.body?.customText || '').trim();

      const subject = db.subjects.find((s) => s.id === subjectId && s.userId === user.id);
      if (!subject) {
        res.status(404).json({ error: 'Please select a valid subject.' });
        return;
      }

      let topic = topicIdInput
        ? db.topics.find((t) => t.id === topicIdInput && t.userId === user.id)
        : undefined;

      const now = new Date().toISOString();
      if (!topic) {
        const title = newTopicTitle || 'Generated Topic';
        topic = {
          id: newId('top'),
          userId: user.id,
          subjectId: subject.id,
          title: title.slice(0, 100),
          status: 'in_progress',
          lastMode: 'notes',
          readingPage: 0,
          readingProgress: 20,
          studyMinutes: 5,
          bestQuizScore: null,
          latestQuizScore: null,
          quizAttemptsCount: 0,
          revisionAttempts: 0,
          masteryLevel: 'new',
          progressPercent: 20,
          notesCount: 0,
          islLessonId: null,
          createdAt: now,
          updatedAt: now,
          completedAt: null,
        };
        db.topics.push(topic);
      }

      const sourceDoc = documentId
        ? db.documents.find((d) => d.id === documentId && d.userId === user.id)
        : undefined;

      const sourceText = sourceDoc?.extractedText || customText || '';
      const generated = await generateStructuredNotesAI({
        subjectName: subject.name,
        topicTitle: topic.title,
        sourceText,
        sourceTitle: sourceDoc?.title,
        language: user.language,
      });

      const note: StructuredNote = {
        id: newId('note'),
        userId: user.id,
        subjectId: subject.id,
        topicId: topic.id,
        sourceDocumentId: sourceDoc?.id ?? null,
        title: String(generated.title || topic.title),
        introduction: String(generated.introduction || ''),
        definitions: Array.isArray(generated.definitions) ? generated.definitions : [],
        importantConcepts: Array.isArray(generated.importantConcepts) ? generated.importantConcepts : [],
        stepByStep: Array.isArray(generated.stepByStep) ? generated.stepByStep : [],
        examples: Array.isArray(generated.examples) ? generated.examples : [],
        keyPoints: Array.isArray(generated.keyPoints) ? generated.keyPoints : [],
        importantTerms: Array.isArray(generated.importantTerms) ? generated.importantTerms : [],
        summary: String(generated.summary || ''),
        practiceQuestions: Array.isArray(generated.practiceQuestions) ? generated.practiceQuestions : [],
        sourceNotice: String(generated.sourceNotice || ''),
        createdAt: now,
        updatedAt: now,
      };

      db.notes.unshift(note);
      topic.studyMinutes += 6;
      topic.lastMode = 'notes';
      topic.updatedAt = now;
      recalculateTopicProgress(topic, db, user.masteryThresholds);
      db.studySessions.push({
        id: newId('ss'),
        userId: user.id,
        subjectId: subject.id,
        topicId: topic.id,
        activity: 'notes',
        durationMinutes: 6,
        startedAt: now,
      });
      saveDb(db);

      res.status(201).json({ note, topic, progress: buildProgressSummary(user, db) });
    } catch (err) {
      handleRouteError(res, err, 'Could not generate structured notes.');
    }
  });

  app.put('/api/notes/:id', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const note = db.notes.find((n) => n.id === req.params.id && n.userId === req.user!.id);
      if (!note) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }
      const b = req.body ?? {};
      if (typeof b.title === 'string') note.title = b.title.slice(0, 160);
      if (typeof b.introduction === 'string') note.introduction = b.introduction;
      if (typeof b.summary === 'string') note.summary = b.summary;
      if (Array.isArray(b.keyPoints)) note.keyPoints = b.keyPoints.map((x: unknown) => String(x));
      if (Array.isArray(b.importantTerms)) note.importantTerms = b.importantTerms.map((x: unknown) => String(x));
      if (Array.isArray(b.definitions)) note.definitions = b.definitions;
      if (Array.isArray(b.importantConcepts)) note.importantConcepts = b.importantConcepts;
      if (Array.isArray(b.stepByStep)) note.stepByStep = b.stepByStep;
      if (Array.isArray(b.examples)) note.examples = b.examples;
      if (Array.isArray(b.practiceQuestions)) note.practiceQuestions = b.practiceQuestions;
      note.updatedAt = new Date().toISOString();
      saveDb(db);
      res.json({ note });
    } catch (err) {
      handleRouteError(res, err, 'Could not save note edits.');
    }
  });

  app.delete('/api/notes/:id', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const target = db.notes.find((n) => n.id === req.params.id && n.userId === req.user!.id);
    if (!target) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    db.notes = db.notes.filter((n) => n.id !== target.id);
    const topic = db.topics.find((t) => t.id === target.topicId && t.userId === req.user!.id);
    if (topic) recalculateTopicProgress(topic, db, req.user!.masteryThresholds);
    saveDb(db);
    res.json({ ok: true, progress: buildProgressSummary(req.user!, db) });
  });

  // ── AI TUTOR ─────────────────────────────────────────────────
  app.post('/api/tutor/ask', requireAuth, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = req.user!;
      const question = String(req.body?.question || '').trim();
      const mode: 'text_visual' | 'isl' = req.body?.mode === 'isl' ? 'isl' : 'text_visual';
      const topicId = String(req.body?.topicId || '').trim() || null;
      const subjectId = String(req.body?.subjectId || '').trim() || null;

      if (question.length < 2 || question.length > 2000) {
        res.status(400).json({ error: 'Please type a question between 2 and 2000 characters.' });
        return;
      }

      const topic = topicId ? db.topics.find((t) => t.id === topicId && t.userId === user.id) : undefined;
      const subject = topic
        ? db.subjects.find((s) => s.id === topic.subjectId && s.userId === user.id)
        : subjectId
          ? db.subjects.find((s) => s.id === subjectId && s.userId === user.id)
          : undefined;

      const history = db.tutorMessages
        .filter((m) => m.userId === user.id && (topic ? m.topicId === topic.id : !m.topicId))
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const relatedDocs = topic
        ? db.documents.filter((d) => d.userId === user.id && d.topicId === topic.id)
        : [];
      const relatedNotes = topic
        ? db.notes.filter((n) => n.userId === user.id && n.topicId === topic.id)
        : [];
      const sourceContext = [
        ...relatedDocs.map((d) => d.extractedText.slice(0, 2500)),
        ...relatedNotes.map((n) => `${n.title}: ${n.introduction}\n${n.summary}`),
      ].join('\n\n');

      const aiReply = await generateTutorReplyAI({
        subjectName: subject?.name || 'General Learning',
        topicTitle: topic?.title || 'Open Study Question',
        question,
        history,
        sourceContext,
        mode,
        language: user.language,
      });

      const now = new Date().toISOString();
      const userMsg: TutorMessage = {
        id: newId('msg'),
        userId: user.id,
        subjectId: subject?.id ?? null,
        topicId: topic?.id ?? null,
        topicLabel: topic?.title || subject?.name || 'General Study',
        role: 'user',
        mode,
        content: question,
        createdAt: now,
      };

      const matchingIsl = topic?.islLessonId
        ? db.islLessons.find((l) => l.id === topic.islLessonId)?.id ?? null
        : db.islLessons.find((l) =>
            (topic?.title || question).toLowerCase().includes(l.subjectTag.toLowerCase().split(' ')[0])
          )?.id ?? null;

      const assistantMsg: TutorMessage = {
        id: newId('msg'),
        userId: user.id,
        subjectId: subject?.id ?? null,
        topicId: topic?.id ?? null,
        topicLabel: topic?.title || subject?.name || 'General Study',
        role: 'assistant',
        mode,
        content: String(aiReply.content || ''),
        visualSteps: Array.isArray(aiReply.visualSteps) ? aiReply.visualSteps : [],
        diagramTable: aiReply.diagramTable ?? null,
        keyTakeaway: String(aiReply.keyTakeaway || ''),
        islLessonId: matchingIsl,
        createdAt: new Date(Date.now() + 10).toISOString(),
      };

      db.tutorMessages.push(userMsg, assistantMsg);
      if (topic) {
        topic.studyMinutes += 3;
        topic.lastMode = 'tutor';
        topic.updatedAt = now;
        recalculateTopicProgress(topic, db, user.masteryThresholds);
      }
      db.studySessions.push({
        id: newId('ss'),
        userId: user.id,
        subjectId: subject?.id ?? null,
        topicId: topic?.id ?? null,
        activity: 'tutor',
        durationMinutes: 3,
        startedAt: now,
      });
      saveDb(db);

      res.status(201).json({
        userMessage: userMsg,
        assistantMessage: assistantMsg,
        progress: buildProgressSummary(user, db),
      });
    } catch (err) {
      handleRouteError(res, err, 'Could not get a response from AI Tutor.');
    }
  });

  app.delete('/api/tutor/clear', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const topicId = String(req.query.topicId || '').trim();
    db.tutorMessages = db.tutorMessages.filter((m) => {
      if (m.userId !== req.user!.id) return true;
      if (topicId) return m.topicId !== topicId;
      return false;
    });
    saveDb(db);
    res.json({ ok: true });
  });

  // ── VISUAL LEARNING ──────────────────────────────────────────
  app.post('/api/visual/explain', requireAuth, uploadImage.single('image'), async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please upload a diagram or study image (PNG, JPG, or WEBP).' });
        return;
      }
      const allowed = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        res.status(400).json({ error: 'Please upload a valid PNG, JPG, or WEBP image.' });
        return;
      }

      const db = getDb();
      const user = req.user!;
      const question = String(req.body?.question || '').trim();
      const subjectId = String(req.body?.subjectId || '').trim() || null;
      const topicId = String(req.body?.topicId || '').trim() || null;

      const aiResult = await explainImageAI({
        base64Data: file.buffer.toString('base64'),
        mimeType: file.mimetype,
        question,
        language: user.language,
      });

      const ext = file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
      const fileId = `${newId('img')}${ext}`;
      const outPath = path.resolve(UPLOAD_DIR, fileId);
      if (!outPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid file destination.' });
        return;
      }
      fs.writeFileSync(outPath, file.buffer);

      const now = new Date().toISOString();
      const explanation: VisualExplanation = {
        id: newId('vis'),
        userId: user.id,
        subjectId: subjectId && db.subjects.some((s) => s.id === subjectId && s.userId === user.id) ? subjectId : null,
        topicId: topicId && db.topics.some((t) => t.id === topicId && t.userId === user.id) ? topicId : null,
        title: String(aiResult.title || 'Explained Study Diagram'),
        mimeType: file.mimetype,
        imageUrl: `/api/media/${fileId}`,
        summary: String(aiResult.summary || ''),
        components: Array.isArray(aiResult.components)
          ? aiResult.components.map((c: { label?: string; role?: string; xPercent?: number; yPercent?: number }) => ({
              label: String(c.label || 'Component'),
              role: String(c.role || ''),
              xPercent: Math.max(8, Math.min(92, Number(c.xPercent ?? 50))),
              yPercent: Math.max(8, Math.min(92, Number(c.yPercent ?? 50))),
            }))
          : [],
        steps: Array.isArray(aiResult.steps) ? aiResult.steps : [],
        examples: Array.isArray(aiResult.examples) ? aiResult.examples.map((x: unknown) => String(x)) : [],
        islLessonId: null,
        createdAt: now,
      };

      db.visualExplanations.unshift(explanation);
      if (explanation.topicId) {
        const topic = db.topics.find((t) => t.id === explanation.topicId && t.userId === user.id);
        if (topic) {
          topic.studyMinutes += 5;
          topic.lastMode = 'visual';
          topic.updatedAt = now;
          recalculateTopicProgress(topic, db, user.masteryThresholds);
        }
      }
      db.studySessions.push({
        id: newId('ss'),
        userId: user.id,
        subjectId: explanation.subjectId,
        topicId: explanation.topicId,
        activity: 'visual',
        durationMinutes: 5,
        startedAt: now,
      });
      saveDb(db);

      res.status(201).json({ visualExplanation: explanation, progress: buildProgressSummary(user, db) });
    } catch (err) {
      handleRouteError(res, err, 'Could not analyze the uploaded image.');
    }
  });

  app.get('/api/media/:fileId', requireAuth, (req: AuthRequest, res) => {
    const fileId = path.basename(String(req.params.fileId || ''));
    if (!/^[a-zA-Z0-9_\-]+\.(png|jpg|jpeg|webp|mp4|webm)$/i.test(fileId)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    const db = getDb();
    const expectedUrl = `/api/media/${fileId}`;
    const ownsVisual = db.visualExplanations.some((v) => v.userId === req.user!.id && v.imageUrl === expectedUrl);
    const isIslVideo = db.islLessons.some((l) => l.videoUrl === expectedUrl);
    if (!ownsVisual && !isIslVideo) {
      res.status(403).json({ error: 'You do not have access to this file.' });
      return;
    }
    const fullPath = path.resolve(UPLOAD_DIR, fileId);
    if (!fullPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(fullPath);
  });

  // ── SIGN LANGUAGE LIBRARY (ATTACHING VERIFIED VIDEOS) ────────
  app.post('/api/isl/:lessonId/attach-video', requireAuth, uploadVideo.single('video'), (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const lesson = db.islLessons.find((l) => l.id === req.params.lessonId);
      if (!lesson) {
        res.status(404).json({ error: 'ISL lesson not found.' });
        return;
      }

      if (req.file) {
        if (!['video/mp4', 'video/webm'].includes(req.file.mimetype)) {
          res.status(400).json({ error: 'Please upload an MP4 or WebM verified ISL video.' });
          return;
        }
        const ext = req.file.mimetype === 'video/webm' ? '.webm' : '.mp4';
        const fileId = `${newId('islvid')}${ext}`;
        const fullPath = path.resolve(UPLOAD_DIR, fileId);
        if (!fullPath.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid destination.' });
          return;
        }
        fs.writeFileSync(fullPath, req.file.buffer);
        lesson.videoUrl = `/api/media/${fileId}`;
        lesson.availabilityNote = 'Verified sign-language video recording attached and ready for playback with synchronized captions.';
        saveDb(db);
        res.json({ lesson });
        return;
      }

      const externalUrl = String(req.body?.videoUrl || '').trim();
      if (!externalUrl || !isSafeMediaUrl(externalUrl)) {
        res.status(400).json({ error: 'Please provide a valid HTTP(S) MP4/WebM video URL or upload a video file.' });
        return;
      }
      lesson.videoUrl = externalUrl;
      lesson.availabilityNote = 'External verified sign-language video linked with synchronized caption segments.';
      saveDb(db);
      res.json({ lesson });
    } catch (err) {
      handleRouteError(res, err, 'Could not attach ISL video.');
    }
  });

  // ── QUIZZES & EVALUATION ─────────────────────────────────────
  app.post('/api/quizzes/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = req.user!;
      const topicId = String(req.body?.topicId || '').trim();
      const questionCount = Number(req.body?.questionCount || 5);

      const topic = db.topics.find((t) => t.id === topicId && t.userId === user.id);
      if (!topic) {
        res.status(404).json({ error: 'Please choose a topic to generate a quiz.' });
        return;
      }
      const subject = db.subjects.find((s) => s.id === topic.subjectId && s.userId === user.id);
      const sourceDocs = db.documents.filter((d) => d.userId === user.id && d.topicId === topic.id);
      const sourceNotes = db.notes.filter((n) => n.userId === user.id && n.topicId === topic.id);
      const sourceText = [
        ...sourceDocs.map((d) => d.extractedText.slice(0, 5000)),
        ...sourceNotes.map((n) => `${n.title}\n${n.introduction}\n${n.keyPoints.join('\n')}\n${n.summary}`),
      ].join('\n\n');

      const generated = await generateQuizAI({
        subjectName: subject?.name || 'General Studies',
        topicTitle: topic.title,
        sourceText,
        questionCount,
        language: user.language,
      });

      const quiz: Quiz = {
        id: newId('quiz'),
        userId: user.id,
        subjectId: topic.subjectId,
        topicId: topic.id,
        title: String(generated.title || `${topic.title} Quiz`),
        questions: (Array.isArray(generated.questions) ? generated.questions : []).map(
          (q: { question?: string; options?: string[]; correctIndex?: number; explanation?: string }) => ({
            id: newId('q'),
            question: String(q.question || ''),
            options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
            correctIndex: Math.max(0, Math.min(3, Number(q.correctIndex ?? 0))),
            explanation: String(q.explanation || ''),
          })
        ),
        createdAt: new Date().toISOString(),
      };

      db.quizzes.unshift(quiz);
      saveDb(db);
      res.status(201).json({ quiz });
    } catch (err) {
      handleRouteError(res, err, 'Could not generate quiz.');
    }
  });

  app.post('/api/quizzes/:id/submit', requireAuth, (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = req.user!;
      const quiz = db.quizzes.find((q) => q.id === req.params.id && q.userId === user.id);
      if (!quiz) {
        res.status(404).json({ error: 'Quiz not found.' });
        return;
      }
      const answers: number[] = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
      let correctCount = 0;
      quiz.questions.forEach((q, idx) => {
        if (answers[idx] === q.correctIndex) correctCount += 1;
      });
      const totalCount = Math.max(1, quiz.questions.length);
      const scorePercent = Math.round((correctCount / totalCount) * 100);
      const masteryLevel = computeMastery(scorePercent, user.masteryThresholds);

      const topic = db.topics.find((t) => t.id === quiz.topicId && t.userId === user.id);
      const subject = db.subjects.find((s) => s.id === quiz.subjectId && s.userId === user.id);
      const now = new Date().toISOString();

      const attempt: QuizAttempt = {
        id: newId('qa'),
        userId: user.id,
        quizId: quiz.id,
        subjectId: quiz.subjectId,
        topicId: quiz.topicId,
        topicTitle: topic?.title || quiz.title,
        subjectName: subject?.name || 'General',
        answers,
        scorePercent,
        correctCount,
        totalCount,
        masteryLevel,
        submittedAt: now,
      };

      db.quizAttempts.unshift(attempt);
      if (topic) {
        topic.studyMinutes += 4;
        topic.lastMode = 'quiz';
        topic.updatedAt = now;
        recalculateTopicProgress(topic, db, user.masteryThresholds);
      }
      db.studySessions.push({
        id: newId('ss'),
        userId: user.id,
        subjectId: quiz.subjectId,
        topicId: quiz.topicId,
        activity: 'quiz',
        durationMinutes: 4,
        startedAt: now,
      });
      saveDb(db);

      res.status(201).json({
        attempt,
        topic,
        progress: buildProgressSummary(user, db),
      });
    } catch (err) {
      handleRouteError(res, err, 'Could not evaluate quiz.');
    }
  });

  // ── PROGRESS RECOMMENDATIONS ─────────────────────────────────
  app.post('/api/progress/recommend', requireAuth, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const user = req.user!;
      const summary = buildProgressSummary(user, db);
      const textSummary = summary.subjectProgress
        .map(
          (s) =>
            `${s.subjectName}: ${s.progressPercent}% progress, ${s.completedCount}/${s.topicsCount} topics completed, avg quiz ${s.avgQuizScore ?? 'not attempted'}%`
        )
        .join('\n');

      const recommendation = await generateRecommendationAI({
        studentName: user.name,
        subjectSummary: `${textSummary}\nNeeds relearning: ${summary.needsRelearningTopics.map((t) => t.title).join(', ') || 'None'}\nRevision recommended: ${summary.needsRevisionTopics.map((t) => t.title).join(', ') || 'None'}\nMastered: ${summary.masteredTopics.map((t) => t.title).join(', ') || 'None'}`,
        language: user.language,
      });
      res.json({ recommendation });
    } catch (err) {
      handleRouteError(res, err, 'Could not generate revision recommendation.');
    }
  });

  // ── VITE / STATIC FRONTEND SERVING ───────────────────────────
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Koko server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Koko server:', err);
  process.exit(1);
});
