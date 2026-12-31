import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type { MasteryThresholds, ProgressSummary, Quiz, QuizAttempt, Subject, Topic } from '../types';

interface QuizScreenProps {
  subjects: Subject[];
  topics: Topic[];
  quizzes: Quiz[];
  thresholds: MasteryThresholds;
  initialTopicId?: string | null;
  onQuizCreated: (quiz: Quiz) => void;
  onQuizSubmitted: (attempt: QuizAttempt, topic: Topic, progress: ProgressSummary) => void;
  onOpenTutor: (topicId: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function QuizScreen({
  subjects,
  topics,
  quizzes,
  thresholds,
  initialTopicId,
  onQuizCreated,
  onQuizSubmitted,
  onOpenTutor,
}: QuizScreenProps) {
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId || topics[0]?.id || '');
  const [questionCount, setQuestionCount] = useState(5);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(
    quizzes.find((q) => q.topicId === (initialTopicId || topics[0]?.id)) || null
  );
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizAttempt | null>(null);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedTopic = topics.find((t) => t.id === selectedTopicId) || null;
  const topicQuizzes = quizzes.filter((q) => q.topicId === selectedTopicId);

  async function handleGenerate() {
    if (!selectedTopicId) {
      setError('Please choose a topic first.');
      return;
    }
    setError('');
    setResult(null);
    setGenerating(true);
    try {
      const res = await api.generateQuiz({ topicId: selectedTopicId, questionCount });
      onQuizCreated(res.quiz);
      setActiveQuiz(res.quiz);
      setAnswers(new Array(res.quiz.questions.length).fill(-1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate quiz.');
    } finally {
      setGenerating(false);
    }
  }

  function startSavedQuiz(q: Quiz) {
    setActiveQuiz(q);
    setAnswers(new Array(q.questions.length).fill(-1));
    setResult(null);
    setError('');
  }

  async function handleSubmit() {
    if (!activeQuiz) return;
    if (answers.some((a) => a < 0)) {
      setError('Please select an answer for every question before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitQuiz(activeQuiz.id, answers);
      setResult(res.attempt);
      onQuizSubmitted(res.attempt, res.topic, res.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not evaluate quiz.');
    } finally {
      setSubmitting(false);
    }
  }

  const masteryText = (score: number) => {
    if (score >= thresholds.mastered) {
      return { label: 'Mastered', detail: 'Excellent understanding! This topic is marked as mastered.', tone: 'text-[#177e63] dark:text-[#6fd9bb]' };
    }
    if (score >= thresholds.revision) {
      return { label: 'Completed · Revision Recommended', detail: 'Solid start. Review any missed explanations and try again to master it.', tone: 'text-[#8c5a09] dark:text-[#fcd37c]' };
    }
    return { label: 'Needs Relearning', detail: 'Let’s revisit the topic notes or ask the AI Tutor, then retake the quiz.', tone: 'text-[#991b1b] dark:text-[#fda4af]' };
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Topic Picker + Generator */}
      <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="quiz-topic" className="block text-sm font-medium mb-1.5">
              Choose Subject &amp; Topic
            </label>
            <select
              id="quiz-topic"
              value={selectedTopicId}
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setActiveQuiz(null);
                setResult(null);
              }}
              className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
            >
              {topics.map((t) => {
                const sub = subjects.find((s) => s.id === t.subjectId)?.name || 'General';
                return (
                  <option key={t.id} value={t.id}>
                    {sub} — {t.title}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="w-28">
            <label htmlFor="quiz-count" className="block text-sm font-medium mb-1.5">
              Questions
            </label>
            <select
              id="quiz-count"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full px-3 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] tabular-nums"
            >
              <option value={3}>3</option>
              <option value={5}>5</option>
              <option value={7}>7</option>
            </select>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
            <span>{generating ? 'Generating…' : 'Generate Quiz'}</span>
          </button>
        </div>

        {topicQuizzes.length > 0 && !activeQuiz && (
          <div className="pt-3 border-t border-[#ece5ff] dark:border-[#322752] space-y-2">
            <p className="text-xs font-semibold text-[#6e648a] dark:text-[#a89dc9]">
              Saved quizzes for this topic
            </p>
            <div className="flex flex-wrap gap-2">
              {topicQuizzes.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => startSavedQuiz(q)}
                  className="px-3.5 py-2 rounded-xl bg-[#f4f0ff] dark:bg-[#2a2047] hover:bg-[#e7dfff] text-xs font-semibold text-[#462390] dark:text-[#d8cbff] cursor-pointer"
                >
                  {q.title} ({q.questions.length} Q)
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-2xl bg-[#fef2f2] dark:bg-[#3a1a22] border border-[#f8c7ce] dark:border-[#6f2c3c] px-4 py-3 text-sm text-[#991b1b] dark:text-[#fecdd3]">
          {error}
        </div>
      )}

      {/* Result Banner */}
      {result && (
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className={`text-sm font-bold ${masteryText(result.scorePercent).tone}`}>
                {masteryText(result.scorePercent).label}
              </p>
              <h2 className="font-display font-bold text-3xl text-[#2e1760] dark:text-white mt-1 tabular-nums">
                Score: {result.scorePercent}% ({result.correctCount} / {result.totalCount} correct)
              </h2>
              <p className="text-sm text-[#5c517a] dark:text-[#c4b8e6] mt-1">
                {masteryText(result.scorePercent).detail}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedTopic && (
                <button
                  type="button"
                  onClick={() => onOpenTutor(selectedTopic.id)}
                  className="px-4 py-2.5 rounded-xl bg-[#f4f0ff] dark:bg-[#2a2047] text-[#462390] dark:text-[#d8cbff] text-xs font-semibold cursor-pointer"
                >
                  Revise with AI Tutor
                </button>
              )}
              <button
                type="button"
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6b3fd4] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New Quiz</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Quiz Questions */}
      {activeQuiz && (
        <div className="space-y-4">
          {activeQuiz.questions.map((q, qIdx) => {
            const chosen = answers[qIdx] ?? -1;
            const isGraded = result !== null;
            const isCorrect = isGraded && chosen === q.correctIndex;

            return (
              <article
                key={q.id}
                className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display font-semibold text-base sm:text-lg text-[#2e1760] dark:text-white">
                    {qIdx + 1}. {q.question}
                  </h3>
                  {isGraded && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                        isCorrect ? 'text-[#177e63] dark:text-[#6fd9bb]' : 'text-[#991b1b] dark:text-[#fda4af]'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      <span>{isCorrect ? 'Correct' : 'Incorrect'}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => {
                    const selected = chosen === oIdx;
                    const correctOpt = isGraded && oIdx === q.correctIndex;
                    const wrongSelected = isGraded && selected && oIdx !== q.correctIndex;

                    let cls =
                      'bg-[#faf9ff] dark:bg-[#241c3d] border-[#dfd6fa] dark:border-[#3e3166] hover:border-[#8057ec] text-[#241c38] dark:text-[#efeaff]';
                    if (correctOpt) {
                      cls = 'bg-[#e6f7f1] dark:bg-[#183d33] border-[#2e997a] text-[#115945] dark:text-[#a8f0da]';
                    } else if (wrongSelected) {
                      cls = 'bg-[#fef2f2] dark:bg-[#3f1c24] border-[#dc2626] text-[#991b1b] dark:text-[#fecdd3]';
                    } else if (selected) {
                      cls = 'bg-[#efeaff] dark:bg-[#34265c] border-[#6b3fd4] text-[#2e1760] dark:text-white';
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={isGraded}
                        onClick={() => {
                          setAnswers((prev) => {
                            const next = [...prev];
                            next[qIdx] = oIdx;
                            return next;
                          });
                        }}
                        className={`text-left rounded-xl border px-4 py-3 text-sm font-medium transition-colors flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <span className="font-bold shrink-0">{OPTION_LETTERS[oIdx]}.</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {isGraded && (
                  <p className="text-sm text-[#4a3f6b] dark:text-[#d5cdee] pt-3 border-t border-[#ece5ff] dark:border-[#322752]">
                    <span className="font-semibold text-[#2e1760] dark:text-white">Explanation: </span>
                    {q.explanation}
                  </p>
                )}
              </article>
            );
          })}

          {!result && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="w-full py-3.5 rounded-2xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white font-semibold shadow-sm cursor-pointer"
            >
              {submitting ? 'Evaluating Answers…' : 'Submit Answer'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
