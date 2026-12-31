import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from './api';
import { AITutorScreen } from './components/AITutorScreen';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { ISLLibraryScreen } from './components/ISLLibraryScreen';
import { KokoMascot } from './components/KokoMascot';
import { NotesMakerScreen } from './components/NotesMakerScreen';
import { ProgressBoardScreen } from './components/ProgressBoardScreen';
import { QuizScreen } from './components/QuizScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SmartReaderScreen } from './components/SmartReaderScreen';
import { UploadScreen } from './components/UploadScreen';
import { VisualLearningScreen } from './components/VisualLearningScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import type {
  AppScreen,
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

export default function App() {
  const [booting, setBooting] = useState(true);
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [notes, setNotes] = useState<StructuredNote[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [visualExplanations, setVisualExplanations] = useState<VisualExplanation[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [islLessons, setIslLessons] = useState<ISLLesson[]>([]);
  const [aiConfigured, setAiConfigured] = useState(true);

  // Cross-screen contextual selections for Continue Learning
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [activeIslLessonId, setActiveIslLessonId] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const data = await api.bootstrap();
    setUser(data.user);
    setSubjects(data.subjects);
    setTopics(data.topics);
    setDocuments(data.documents);
    setNotes(data.notes);
    setTutorMessages(data.tutorMessages);
    setVisualExplanations(data.visualExplanations);
    setQuizzes(data.quizzes);
    setProgress(data.progress);
    setIslLessons(data.islLessons);
    setAiConfigured(data.aiConfigured);
    if (!activeDocId && data.documents[0]) setActiveDocId(data.documents[0].id);
    setScreen('dashboard');
  }, [activeDocId]);

  // Initial session check on page load / refresh
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.bootstrap();
        if (!active) return;
        setUser(data.user);
        setSubjects(data.subjects);
        setTopics(data.topics);
        setDocuments(data.documents);
        setNotes(data.notes);
        setTutorMessages(data.tutorMessages);
        setVisualExplanations(data.visualExplanations);
        setQuizzes(data.quizzes);
        setProgress(data.progress);
        setIslLessons(data.islLessons);
        setAiConfigured(data.aiConfigured);
        if (data.documents[0]) setActiveDocId(data.documents[0].id);
        setScreen('dashboard');
      } catch {
        if (!active) return;
        setScreen('welcome');
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Sync theme and high-contrast classes cleanly onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (user?.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (user?.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [user?.theme, user?.highContrast]);

  function handleOpenTopic(topic: Topic) {
    setActiveTopicId(topic.id);
    const matchingDoc = documents.find((d) => d.topicId === topic.id);
    if (matchingDoc) setActiveDocId(matchingDoc.id);

    if (topic.lastMode === 'reader' && matchingDoc) {
      setScreen('reader');
    } else if (topic.lastMode === 'tutor') {
      setScreen('tutor');
    } else if (topic.lastMode === 'visual') {
      setScreen('visual');
    } else if (topic.lastMode === 'isl' && topic.islLessonId) {
      setActiveIslLessonId(topic.islLessonId);
      setScreen('isl');
    } else if (topic.lastMode === 'quiz') {
      setScreen('quiz');
    } else {
      setScreen('notes');
    }
  }

  function handleOpenTopicById(topicId: string) {
    const t = topics.find((item) => item.id === topicId);
    if (t) handleOpenTopic(t);
  }

  async function handleSaveSettings(patch: Partial<UserProfile>) {
    const res = await api.updateSettings(patch);
    setUser(res.user);
    setProgress(res.progress);
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setSubjects([]);
    setTopics([]);
    setDocuments([]);
    setNotes([]);
    setTutorMessages([]);
    setVisualExplanations([]);
    setQuizzes([]);
    setProgress(null);
    setActiveDocId(null);
    setActiveTopicId(null);
    setScreen('welcome');
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[#f7f5ff] dark:bg-[#120e1e] flex flex-col items-center justify-center gap-4">
        <KokoMascot size="lg" className="rounded-3xl shadow-md" />
        <div className="flex items-center gap-2 text-sm font-medium text-[#592eb5] dark:text-[#d0c0ff]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Opening Koko…</span>
        </div>
      </div>
    );
  }

  if (screen === 'welcome' || !user) {
    if (screen === 'auth') {
      return (
        <AuthScreen
          onBack={() => setScreen('welcome')}
          onAuthenticated={loadWorkspace}
        />
      );
    }
    return <WelcomeScreen onGetStarted={() => setScreen('auth')} />;
  }

  const screenMeta: Partial<Record<AppScreen, { title: string; subtitle: string; back: AppScreen }>> = {
    upload: {
      title: 'Upload Study Material',
      subtitle: 'PDF, Word (.docx), Text (.txt), or Markdown files extracted automatically.',
      back: 'dashboard',
    },
    reader: {
      title: 'Smart Reader',
      subtitle: 'Clear, distraction-free reading with search, highlights, and saved positions.',
      back: 'dashboard',
    },
    notes: {
      title: 'Notes Maker',
      subtitle: 'Structured, source-grounded notes you can edit, organize, and revisit.',
      back: 'dashboard',
    },
    tutor: {
      title: 'AI Tutor',
      subtitle: 'Visual step-by-step explanations and Indian Sign Language reference mode.',
      back: 'dashboard',
    },
    visual: {
      title: 'Visual Learning',
      subtitle: 'Upload diagrams for interactive labelled parts and step-by-step walkthroughs.',
      back: 'dashboard',
    },
    isl: {
      title: 'Sign Language Support (ISL)',
      subtitle: 'Verified Indian Sign Language reference library with synchronized captions.',
      back: 'dashboard',
    },
    quiz: {
      title: 'Topic Quiz',
      subtitle: 'Check your understanding with instant feedback and clear explanations.',
      back: 'dashboard',
    },
    progress: {
      title: 'My Learning Progress',
      subtitle: 'Track mastery from study sessions, quizzes, and revision attempts.',
      back: 'dashboard',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Manage your profile, language, appearance, and mastery rules.',
      back: 'dashboard',
    },
  };

  const meta = screenMeta[screen];

  return (
    <AppShell
      screen={screen}
      title={meta?.title}
      subtitle={meta?.subtitle}
      onNavigate={(next) => setScreen(next)}
      onBack={meta ? () => setScreen(meta.back) : undefined}
      aiConfigured={aiConfigured}
    >
      {screen === 'dashboard' && progress && (
        <DashboardScreen
          user={user}
          subjects={subjects}
          topics={topics}
          progress={progress}
          onNavigate={(next) => setScreen(next)}
          onOpenTopic={handleOpenTopic}
          onOpenQuiz={(topicId) => {
            setActiveTopicId(topicId);
            setScreen('quiz');
          }}
        />
      )}

      {screen === 'upload' && (
        <UploadScreen
          subjects={subjects}
          topics={topics}
          onUploaded={(doc, nextSubjects, nextTopics, openTarget) => {
            setDocuments((prev) => [doc, ...prev]);
            setSubjects(nextSubjects);
            setTopics(nextTopics);
            setActiveDocId(doc.id);
            if (doc.topicId) setActiveTopicId(doc.topicId);
            setScreen(openTarget);
          }}
        />
      )}

      {screen === 'reader' && (
        <SmartReaderScreen
          documents={documents}
          subjects={subjects}
          selectedDocId={activeDocId}
          fontSize={user.fontSize}
          highContrast={user.highContrast}
          onSelectDoc={(id) => setActiveDocId(id)}
          onUpdateDocument={(updated) => {
            setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          }}
          onDeleteDocument={(docId) => {
            setDocuments((prev) => prev.filter((d) => d.id !== docId));
            if (activeDocId === docId) setActiveDocId(null);
          }}
          onChangeFontSize={(size) => {
            setUser((u) => (u ? { ...u, fontSize: size } : u));
            void api.updateSettings({ fontSize: size });
          }}
          onToggleContrast={() => {
            const next = !user.highContrast;
            setUser((u) => (u ? { ...u, highContrast: next } : u));
            void api.updateSettings({ highContrast: next });
          }}
          onOpenUpload={() => setScreen('upload')}
          onGenerateNotesForDoc={(doc) => {
            setActiveDocId(doc.id);
            setActiveTopicId(doc.topicId);
            setScreen('notes');
          }}
        />
      )}

      {screen === 'notes' && (
        <NotesMakerScreen
          subjects={subjects}
          topics={topics}
          documents={documents}
          notes={notes}
          preselectedDocId={activeDocId}
          preselectedTopicId={activeTopicId}
          onNoteCreated={(note, topic, nextProgress) => {
            setNotes((prev) => [note, ...prev]);
            setTopics((prev) => {
              const exists = prev.some((t) => t.id === topic.id);
              return exists ? prev.map((t) => (t.id === topic.id ? topic : t)) : [topic, ...prev];
            });
            setProgress(nextProgress);
          }}
          onNoteUpdated={(updated) => {
            setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
          }}
          onNoteDeleted={(noteId, nextProgress) => {
            setNotes((prev) => prev.filter((n) => n.id !== noteId));
            setProgress(nextProgress);
          }}
          onOpenTutor={(topicId) => {
            setActiveTopicId(topicId);
            setScreen('tutor');
          }}
          onOpenQuiz={(topicId) => {
            setActiveTopicId(topicId);
            setScreen('quiz');
          }}
        />
      )}

      {screen === 'tutor' && (
        <AITutorScreen
          subjects={subjects}
          topics={topics}
          messages={tutorMessages}
          islLessons={islLessons}
          initialTopicId={activeTopicId}
          onMessagesAdded={(uMsg, aMsg, nextProgress) => {
            setTutorMessages((prev) => [...prev, uMsg, aMsg]);
            setProgress(nextProgress);
          }}
          onCleared={(topicId) => {
            setTutorMessages((prev) =>
              topicId ? prev.filter((m) => m.topicId !== topicId) : []
            );
          }}
          onOpenIslLesson={(lessonId) => {
            setActiveIslLessonId(lessonId);
            setScreen('isl');
          }}
        />
      )}

      {screen === 'visual' && (
        <VisualLearningScreen
          subjects={subjects}
          topics={topics}
          explanations={visualExplanations}
          onExplained={(item, nextProgress) => {
            setVisualExplanations((prev) => [item, ...prev]);
            setProgress(nextProgress);
          }}
          onOpenIslLesson={(lessonId) => {
            setActiveIslLessonId(lessonId);
            setScreen('isl');
          }}
        />
      )}

      {screen === 'isl' && (
        <ISLLibraryScreen
          lessons={islLessons}
          initialLessonId={activeIslLessonId}
          onLessonUpdated={(updated) => {
            setIslLessons((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          }}
        />
      )}

      {screen === 'quiz' && (
        <QuizScreen
          subjects={subjects}
          topics={topics}
          quizzes={quizzes}
          thresholds={user.masteryThresholds}
          initialTopicId={activeTopicId}
          onQuizCreated={(quiz) => setQuizzes((prev) => [quiz, ...prev])}
          onQuizSubmitted={(_attempt: QuizAttempt, updatedTopic, nextProgress) => {
            setTopics((prev) => prev.map((t) => (t.id === updatedTopic.id ? updatedTopic : t)));
            setProgress(nextProgress);
          }}
          onOpenTutor={(topicId) => {
            setActiveTopicId(topicId);
            setScreen('tutor');
          }}
        />
      )}

      {screen === 'progress' && progress && (
        <ProgressBoardScreen
          progress={progress}
          onOpenTopicById={handleOpenTopicById}
          onOpenQuiz={(topicId) => {
            setActiveTopicId(topicId);
            setScreen('quiz');
          }}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          user={user}
          onSaveSettings={handleSaveSettings}
          onLogout={handleLogout}
        />
      )}
    </AppShell>
  );
}
