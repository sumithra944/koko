import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  HandMetal,
  MessageSquareText,
  Plus,
  X,
} from 'lucide-react';
import type { AppScreen, ProgressSummary, Subject, Topic, UserProfile } from '../types';
import { KokoMascot } from './KokoMascot';

interface DashboardScreenProps {
  user: UserProfile;
  subjects: Subject[];
  topics: Topic[];
  progress: ProgressSummary;
  onNavigate: (screen: AppScreen) => void;
  onOpenTopic: (topic: Topic) => void;
  onOpenQuiz: (topicId: string) => void;
}

const FEATURE_CARDS: {
  id: AppScreen;
  title: string;
  description: string;
  icon: typeof BookOpen;
  tint: string;
}[] = [
  {
    id: 'reader',
    title: 'SMART READER',
    description: 'Read PDFs and text with clear spacing, search, and highlights.',
    icon: BookOpen,
    tint: 'bg-[#efeaff] dark:bg-[#2d2150] text-[#592eb5] dark:text-[#d0c0ff]',
  },
  {
    id: 'tutor',
    title: 'AI TUTOR',
    description: 'Step-by-step text explanations with visual and ISL modes.',
    icon: MessageSquareText,
    tint: 'bg-[#e8f0ff] dark:bg-[#1e2a4a] text-[#2850a7] dark:text-[#a8c5ff]',
  },
  {
    id: 'visual',
    title: 'VISUAL LEARNING',
    description: 'Upload diagrams for labelled breakdowns and guided steps.',
    icon: Eye,
    tint: 'bg-[#e7f6f2] dark:bg-[#173632] text-[#176c5b] dark:text-[#90e0ce]',
  },
  {
    id: 'notes',
    title: 'NOTES MAKER',
    description: 'Turn study files into structured, editable, saved notes.',
    icon: FileText,
    tint: 'bg-[#fdf1ff] dark:bg-[#382147] text-[#7c309b] dark:text-[#e7b6ff]',
  },
];

export function DashboardScreen({
  user,
  subjects,
  topics,
  progress,
  onNavigate,
  onOpenTopic,
  onOpenQuiz,
}: DashboardScreenProps) {
  const [selectedCompletedSubject, setSelectedCompletedSubject] = useState<Subject | null>(null);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const ongoingTopics = topics
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const completedTopics = topics.filter((t) => t.status === 'completed');
  const completedSubjectIds = Array.from(new Set(completedTopics.map((t) => t.subjectId)));
  const completedSubjects = completedSubjectIds
    .map((id) => subjectMap.get(id))
    .filter((s): s is Subject => Boolean(s));

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  const welcomeMessage =
    ongoingTopics.length > 0
      ? `You have ${ongoingTopics.length} ongoing topic${ongoingTopics.length === 1 ? '' : 's'} and ${progress.topicsCompleted} completed. Overall progress is ${progress.overallProgressPercent}%.`
      : 'Ready for a fresh study session? Upload a document or pick a feature below to start learning.';

  return (
    <div className="space-y-8">
      {/* 1. Personalised Greeting */}
      <section>
        <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#2e1760] dark:text-white">
          Hello, {firstName} 💜
        </h1>
        <p className="mt-1.5 text-base sm:text-lg text-[#5c517a] dark:text-[#bfb3de]">
          What would you like to learn today?
        </p>
      </section>

      {/* 2. Welcome / Progress Area */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] shadow-sm border border-[#e6defc] dark:border-[#322752] p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <KokoMascot size="md" className="rounded-2xl border border-[#ece5ff]" />
          <div className="min-w-0">
            <h2 className="font-display font-semibold text-lg text-[#2e1760] dark:text-white">
              Your learning journey
            </h2>
            <p className="text-sm sm:text-base text-[#5c517a] dark:text-[#bfb3de] mt-1 max-w-xl">
              {welcomeMessage}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
              <span>{progress.totalStudySessions} study sessions</span>
              <span aria-hidden="true">·</span>
              <span>{progress.totalStudyMinutes} min studied</span>
              <span aria-hidden="true">·</span>
              <span>{progress.topicsCompleted} completed</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('isl')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#efeaff] dark:bg-[#2c214d] hover:bg-[#e1d6ff] dark:hover:bg-[#3a2c63] text-[#4c269c] dark:text-[#ded2ff] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <HandMetal className="w-4 h-4" />
          <span>ISL Library</span>
        </button>
      </section>

      {/* 3. Four Feature Cards in Two-Column Layout */}
      <section aria-label="Learning features">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-left rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] hover:border-[#b79ef6] dark:hover:border-[#6b3fd4] p-6 shadow-sm hover:shadow-md transition-all duration-150 cursor-pointer flex items-start gap-4"
              >
                <div className={`w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 ${card.tint}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-base tracking-wide text-[#2e1760] dark:text-white">
                      {card.title}
                    </h2>
                    <ArrowRight className="w-4 h-4 text-[#8057ec] opacity-70 group-hover:translate-x-0.5 group-hover:opacity-100 transition-all shrink-0" />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#645a80] dark:text-[#b4a9d4]">
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Continue Learning (+ Upload button beside heading) */}
      <section aria-labelledby="continue-heading">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <h2 id="continue-heading" className="font-display font-bold text-xl sm:text-2xl text-[#2e1760] dark:text-white">
              Continue Learning
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              aria-label="Upload study material"
              title="Upload study material"
              className="w-9 h-9 rounded-full bg-[#6b3fd4] hover:bg-[#592eb5] text-white inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
          <span className="text-xs font-medium text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
            {ongoingTopics.length} active
          </span>
        </div>

        {ongoingTopics.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-8 text-center">
            <p className="text-base font-medium text-[#2e1760] dark:text-white">
              All current topics are completed.
            </p>
            <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
              Click the + button above to upload a new document and keep growing.
            </p>
          </div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto pr-1 space-y-3">
            {ongoingTopics.map((topic) => {
              const subject = subjectMap.get(topic.subjectId);
              return (
                <article
                  key={topic.id}
                  className="rounded-2xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6e648a] dark:text-[#a89dc9]">
                      <span className="text-[#592eb5] dark:text-[#cbb9ff] font-semibold">
                        {subject?.name || 'General'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Last viewed: {topic.lastMode}</span>
                      {topic.bestQuizScore !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Quiz {topic.bestQuizScore}%</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display font-semibold text-lg text-[#2e1760] dark:text-white mt-1 truncate">
                      {topic.title}
                    </h3>
                    <div className="mt-3 flex items-center gap-3">
                      <div
                        className="flex-1 h-2.5 rounded-full bg-[#efeaff] dark:bg-[#2c224a] overflow-hidden"
                        role="progressbar"
                        aria-valuenow={topic.progressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${topic.title} progress`}
                      >
                        <div
                          className="h-full rounded-full bg-[#6b3fd4] dark:bg-[#9c7cf8] transition-all duration-300"
                          style={{ width: `${Math.max(4, topic.progressPercent)}%` }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-[#462390] dark:text-[#d8cbff] tabular-nums w-11 text-right">
                        {topic.progressPercent}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenQuiz(topic.id)}
                      className="px-3.5 py-2.5 rounded-xl bg-[#f4f0ff] dark:bg-[#2a2047] hover:bg-[#e7dfff] dark:hover:bg-[#382b5c] text-[#462390] dark:text-[#d8cbff] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Take Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTopic(topic)}
                      className="px-5 py-2.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Continue
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Completed Learning */}
      <section aria-labelledby="completed-heading">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="completed-heading" className="font-display font-bold text-xl sm:text-2xl text-[#2e1760] dark:text-white">
            Completed Learning
          </h2>
          <span className="text-xs font-medium text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
            {completedTopics.length} completed topic{completedTopics.length === 1 ? '' : 's'}
          </span>
        </div>

        {completedSubjects.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 text-sm text-[#645a80] dark:text-[#b4a9d4]">
            Complete a topic quiz with {user.masteryThresholds.revision}% or higher to see subjects appear here.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedSubjects.map((subject) => {
              const subCompleted = completedTopics.filter((t) => t.subjectId === subject.id);
              const avgScore = Math.round(
                subCompleted.reduce((acc, t) => acc + (t.bestQuizScore ?? 0), 0) / Math.max(1, subCompleted.length)
              );
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => setSelectedCompletedSubject(subject)}
                  className="text-left rounded-2xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] hover:border-[#6b3fd4] p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-semibold text-lg text-[#2e1760] dark:text-white">
                      {subject.name}
                    </h3>
                    <CheckCircle2 className="w-5 h-5 text-[#177e63] dark:text-[#6fd9bb] shrink-0" />
                  </div>
                  <p className="text-xs text-[#645a80] dark:text-[#b4a9d4] mt-2 tabular-nums">
                    {subCompleted.length} completed topic{subCompleted.length === 1 ? '' : 's'} · Avg score {avgScore}%
                  </p>
                  <span className="inline-block mt-3 text-sm font-medium text-[#6b3fd4] dark:text-[#c6b3ff]">
                    View history →
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Completed Subject History Modal */}
      {selectedCompletedSubject && (
        <div
          className="fixed inset-0 z-50 bg-[#170f2e]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedCompletedSubject.name} completed learning history`}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-xl p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#ece5ff] dark:border-[#322752]">
              <div>
                <h3 className="font-display font-bold text-xl text-[#2e1760] dark:text-white">
                  {selectedCompletedSubject.name}
                </h3>
                <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-0.5">
                  Completed topics &amp; learning history
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompletedSubject(null)}
                aria-label="Close history"
                className="p-2 rounded-xl hover:bg-[#efeaff] dark:hover:bg-[#2c214d] text-[#5c517a] dark:text-[#c4b8e6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {completedTopics
                .filter((t) => t.subjectId === selectedCompletedSubject.id)
                .map((topic) => (
                  <div
                    key={topic.id}
                    className="rounded-2xl bg-[#faf8ff] dark:bg-[#241c3d] border border-[#ece5ff] dark:border-[#382d59] p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="font-semibold text-[#2e1760] dark:text-white">{topic.title}</h4>
                      <span className="text-xs font-semibold text-[#177e63] dark:text-[#6fd9bb] tabular-nums">
                        {topic.masteryLevel === 'mastered' ? 'Mastered' : 'Completed'} · {topic.bestQuizScore ?? 0}%
                      </span>
                    </div>
                    <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
                      {topic.studyMinutes} min studied · {topic.quizAttemptsCount} quiz attempt{topic.quizAttemptsCount === 1 ? '' : 's'}
                      {topic.completedAt ? ` · Completed ${new Date(topic.completedAt).toLocaleDateString()}` : ''}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCompletedSubject(null);
                          onOpenTopic(topic);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#6b3fd4] text-white text-xs font-medium cursor-pointer"
                      >
                        Review topic
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCompletedSubject(null);
                          onOpenQuiz(topic.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1c1630] border border-[#dcd2fa] dark:border-[#42356b] text-[#462390] dark:text-[#d8cbff] text-xs font-medium cursor-pointer"
                      >
                        Retake quiz
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
