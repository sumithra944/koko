import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock, Loader2, Sparkles, Target, AlertTriangle } from 'lucide-react';
import { api } from '../api';
import type { ProgressSummary } from '../types';

interface ProgressBoardScreenProps {
  progress: ProgressSummary;
  onOpenTopicById: (topicId: string) => void;
  onOpenQuiz: (topicId: string) => void;
}

export function ProgressBoardScreen({
  progress,
  onOpenTopicById,
  onOpenQuiz,
}: ProgressBoardScreenProps) {
  const [aiRec, setAiRec] = useState<{ headline: string; recommendations: string[] } | null>(null);
  const [loadingRec, setLoadingRec] = useState(false);
  const [error, setError] = useState('');

  async function fetchRecommendation() {
    setError('');
    setLoadingRec(true);
    try {
      const res = await api.getRecommendation();
      setAiRec(res.recommendation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch recommendation.');
    } finally {
      setLoadingRec(false);
    }
  }

  const kpis = [
    { label: 'Total study sessions', value: progress.totalStudySessions, icon: Target },
    { label: 'Total study time', value: `${progress.totalStudyMinutes} min`, icon: Clock },
    { label: 'Topics completed', value: progress.topicsCompleted, icon: CheckCircle2 },
    { label: 'Topics remaining', value: progress.topicsRemaining, icon: AlertTriangle },
  ];

  const chartData = progress.subjectProgress.map((s) => ({
    name: s.subjectName.length > 14 ? `${s.subjectName.slice(0, 12)}…` : s.subjectName,
    progress: s.progressPercent,
    quiz: s.avgQuizScore ?? 0,
  }));

  return (
    <div className="space-y-7">
      {/* Four Main Progress Indicators */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-[#efeaff] dark:bg-[#2f2354] text-[#6b3fd4] dark:text-[#c6b3ff] flex items-center justify-center mb-3">
                <Icon className="w-5 h-5" />
              </div>
              <p className="font-display font-bold text-2xl sm:text-3xl text-[#2e1760] dark:text-white tabular-nums">
                {kpi.value}
              </p>
              <p className="text-xs sm:text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
                {kpi.label}
              </p>
            </div>
          );
        })}
      </section>

      {/* Overall Progress + AI Revision Coach */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white">
                Overall Mastery Progress
              </h2>
              <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-0.5 tabular-nums">
                Mastered ≥ {progress.masteryThresholds.mastered}% · Revision {progress.masteryThresholds.revision}–{progress.masteryThresholds.mastered - 1}% · Relearn &lt; {progress.masteryThresholds.revision}%
              </p>
            </div>
            <span className="font-display font-bold text-2xl text-[#6b3fd4] dark:text-[#c6b3ff] tabular-nums">
              {progress.overallProgressPercent}%
            </span>
          </div>

          <div className="h-3 rounded-full bg-[#efeaff] dark:bg-[#2c224a] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#6b3fd4] dark:bg-[#9c7cf8]"
              style={{ width: `${Math.max(2, progress.overallProgressPercent)}%` }}
            />
          </div>

          {/* Subject-wise progress bars */}
          <div className="space-y-4 pt-2">
            {progress.subjectProgress.map((row) => (
              <div key={row.subjectId}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-semibold text-[#2e1760] dark:text-white">{row.subjectName}</span>
                  <span className="text-xs text-[#645a80] dark:text-[#b4a9d4] tabular-nums">
                    {row.progressPercent}% · {row.completedCount}/{row.topicsCount} completed
                    {row.avgQuizScore !== null ? ` · Avg quiz ${row.avgQuizScore}%` : ''}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#efeaff] dark:bg-[#2c224a] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#8057ec] dark:bg-[#a486fa]"
                    style={{ width: `${Math.max(3, row.progressPercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Recommendation Panel */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#6b3fd4]" />
              <span>AI Revision Coach</span>
            </h2>
            {aiRec ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[#2e1760] dark:text-white">{aiRec.headline}</p>
                <ul className="space-y-2 text-sm text-[#4a3f6b] dark:text-[#d5cdee] list-disc pl-5">
                  {aiRec.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] leading-relaxed">
                Ask Koko to analyze your quiz results, study sessions, and weak spots to recommend what to revise next.
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#fda4af] font-medium">
                {error}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={loadingRec}
            onClick={fetchRecommendation}
            className="w-full py-3 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            {loadingRec && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{aiRec ? 'Refresh Recommendations' : 'Recommend Next Steps'}</span>
          </button>
        </div>
      </section>

      {/* Subject Comparison Chart */}
      {chartData.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm">
          <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white mb-4">
            Subject Progress vs Quiz Scores (%)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8e1fb" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#645a80' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#645a80' }} />
                <Tooltip />
                <Bar dataKey="progress" name="Overall Progress %" fill="#6b3fd4" radius={[6, 6, 0, 0]} />
                <Bar dataKey="quiz" name="Avg Quiz Score %" fill="#b8a1fa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Mastery Buckets */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm">
          <h3 className="font-display font-bold text-base text-[#177e63] dark:text-[#6fd9bb] mb-3">
            Mastered ({progress.masteredTopics.length})
          </h3>
          {progress.masteredTopics.length === 0 ? (
            <p className="text-xs text-[#6e648a] dark:text-[#a89dc9]">Score {progress.masteryThresholds.mastered}%+ on a quiz to master topics.</p>
          ) : (
            <ul className="space-y-2">
              {progress.masteredTopics.map((t) => (
                <li key={t.topicId} className="text-sm flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTopicById(t.topicId)}
                    className="text-left font-medium text-[#2e1760] dark:text-white hover:underline truncate cursor-pointer"
                  >
                    {t.title}
                  </button>
                  <span className="text-xs font-semibold tabular-nums text-[#177e63] dark:text-[#6fd9bb] shrink-0">
                    {t.score}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm">
          <h3 className="font-display font-bold text-base text-[#8c5a09] dark:text-[#fcd37c] mb-3">
            Needs Revision ({progress.needsRevisionTopics.length})
          </h3>
          {progress.needsRevisionTopics.length === 0 ? (
            <p className="text-xs text-[#6e648a] dark:text-[#a89dc9]">No topics currently waiting for revision.</p>
          ) : (
            <ul className="space-y-2">
              {progress.needsRevisionTopics.map((t) => (
                <li key={t.topicId} className="text-sm flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenQuiz(t.topicId)}
                    className="text-left font-medium text-[#2e1760] dark:text-white hover:underline truncate cursor-pointer"
                  >
                    {t.title}
                  </button>
                  <span className="text-xs font-semibold tabular-nums text-[#8c5a09] dark:text-[#fcd37c] shrink-0">
                    {t.score}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm">
          <h3 className="font-display font-bold text-base text-[#991b1b] dark:text-[#fda4af] mb-3">
            Relearn Recommended ({progress.needsRelearningTopics.length})
          </h3>
          {progress.needsRelearningTopics.length === 0 ? (
            <p className="text-xs text-[#6e648a] dark:text-[#a89dc9]">Great work — no topics below {progress.masteryThresholds.revision}%.</p>
          ) : (
            <ul className="space-y-2">
              {progress.needsRelearningTopics.map((t) => (
                <li key={t.topicId} className="text-sm flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTopicById(t.topicId)}
                    className="text-left font-medium text-[#2e1760] dark:text-white hover:underline truncate cursor-pointer"
                  >
                    {t.title}
                  </button>
                  <span className="text-xs font-semibold tabular-nums text-[#991b1b] dark:text-[#fda4af] shrink-0">
                    {t.score}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Quiz Scores History */}
      <section className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 shadow-sm">
        <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white mb-4">
          Recent Quiz Scores
        </h2>
        {progress.quizHistory.length === 0 ? (
          <p className="text-sm text-[#645a80] dark:text-[#b4a9d4]">No quizzes submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#ece5ff] dark:border-[#322752] text-left text-xs text-[#6e648a] dark:text-[#a89dc9]">
                  <th className="py-2.5 pr-4 font-semibold">Subject</th>
                  <th className="py-2.5 pr-4 font-semibold">Topic</th>
                  <th className="py-2.5 pr-4 font-semibold">Score</th>
                  <th className="py-2.5 pr-4 font-semibold">Outcome</th>
                  <th className="py-2.5 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2edff] dark:divide-[#292042]">
                {progress.quizHistory.slice(0, 12).map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4 font-medium text-[#2e1760] dark:text-white">{a.subjectName}</td>
                    <td className="py-3 pr-4 text-[#4f446e] dark:text-[#cec5ea]">{a.topicTitle}</td>
                    <td className="py-3 pr-4 font-semibold tabular-nums">{a.scorePercent}%</td>
                    <td className="py-3 pr-4 text-xs capitalize">
                      {a.masteryLevel.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 text-xs text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
                      {new Date(a.submittedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
