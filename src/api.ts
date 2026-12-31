import type {
  BootstrapResponse,
  ISLLesson,
  ProgressSummary,
  Quiz,
  QuizAttempt,
  StructuredNote,
  StudyDocument,
  Subject,
  Topic,
  TutorMessage,
  UserProfile,
  VisualExplanation,
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'koko-app');
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapResponse>('/api/bootstrap'),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateSettings: (payload: Partial<UserProfile>) =>
    request<{ user: UserProfile; progress: ProgressSummary }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createSubject: (payload: { name: string; description?: string; accent?: Subject['accent'] }) =>
    request<{ subject: Subject }>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTopic: (payload: { subjectId: string; title: string }) =>
    request<{ topic: Topic }>('/api/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTopicPosition: (
    topicId: string,
    payload: {
      lastMode?: Topic['lastMode'];
      readingPage?: number;
      readingProgress?: number;
      addMinutes?: number;
      logSession?: boolean;
    }
  ) =>
    request<{ topic: Topic; progress: ProgressSummary }>(`/api/topics/${topicId}/position`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadDocument: (formData: FormData) =>
    request<{ document: StudyDocument; subjects: Subject[]; topics: Topic[] }>('/api/documents/upload', {
      method: 'POST',
      body: formData,
    }),

  updateDocumentPosition: (docId: string, readingPage: number) =>
    request<{ document: StudyDocument }>(`/api/documents/${docId}/position`, {
      method: 'PATCH',
      body: JSON.stringify({ readingPage }),
    }),

  addHighlight: (
    docId: string,
    payload: { pageIndex: number; text: string; note?: string; color?: 'lavender' | 'amber' | 'mint' }
  ) =>
    request<{ document: StudyDocument }>(`/api/documents/${docId}/highlights`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteHighlight: (docId: string, hlId: string) =>
    request<{ document: StudyDocument }>(`/api/documents/${docId}/highlights/${hlId}`, {
      method: 'DELETE',
    }),

  deleteDocument: (docId: string) =>
    request<{ ok: boolean }>(`/api/documents/${docId}`, { method: 'DELETE' }),

  generateNote: (payload: {
    subjectId: string;
    topicId?: string;
    newTopicTitle?: string;
    documentId?: string;
    customText?: string;
  }) =>
    request<{ note: StructuredNote; topic: Topic; progress: ProgressSummary }>('/api/notes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateNote: (noteId: string, payload: Partial<StructuredNote>) =>
    request<{ note: StructuredNote }>(`/api/notes/${noteId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteNote: (noteId: string) =>
    request<{ ok: boolean; progress: ProgressSummary }>(`/api/notes/${noteId}`, {
      method: 'DELETE',
    }),

  askTutor: (payload: {
    question: string;
    mode: 'text_visual' | 'isl';
    topicId?: string | null;
    subjectId?: string | null;
  }) =>
    request<{ userMessage: TutorMessage; assistantMessage: TutorMessage; progress: ProgressSummary }>(
      '/api/tutor/ask',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  clearTutor: (topicId?: string) =>
    request<{ ok: boolean }>(`/api/tutor/clear${topicId ? `?topicId=${encodeURIComponent(topicId)}` : ''}`, {
      method: 'DELETE',
    }),

  explainImage: (formData: FormData) =>
    request<{ visualExplanation: VisualExplanation; progress: ProgressSummary }>('/api/visual/explain', {
      method: 'POST',
      body: formData,
    }),

  attachIslVideo: (lessonId: string, formDataOrUrl: FormData | { videoUrl: string }) =>
    request<{ lesson: ISLLesson }>(`/api/isl/${lessonId}/attach-video`, {
      method: 'POST',
      body: formDataOrUrl instanceof FormData ? formDataOrUrl : JSON.stringify(formDataOrUrl),
    }),

  generateQuiz: (payload: { topicId: string; questionCount?: number }) =>
    request<{ quiz: Quiz }>('/api/quizzes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitQuiz: (quizId: string, answers: number[]) =>
    request<{ attempt: QuizAttempt; topic: Topic; progress: ProgressSummary }>(`/api/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  getRecommendation: () =>
    request<{ recommendation: { headline: string; recommendations: string[] } }>('/api/progress/recommend', {
      method: 'POST',
    }),
};
