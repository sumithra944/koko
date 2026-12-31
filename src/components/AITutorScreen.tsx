import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  HandMetal,
  Loader2,
  Send,
  Trash2,
  Eye,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api';
import type { ISLLesson, ProgressSummary, Subject, Topic, TutorMessage } from '../types';
import { KokoMascot } from './KokoMascot';

interface AITutorScreenProps {
  subjects: Subject[];
  topics: Topic[];
  messages: TutorMessage[];
  islLessons: ISLLesson[];
  initialTopicId?: string | null;
  onMessagesAdded: (userMsg: TutorMessage, assistantMsg: TutorMessage, progress: ProgressSummary) => void;
  onCleared: (topicId?: string) => void;
  onOpenIslLesson: (lessonId: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Explain this concept simply',
  'Give an example',
  'Summarise this topic',
  'Test my understanding',
];

export function AITutorScreen({
  subjects,
  topics,
  messages,
  islLessons,
  initialTopicId,
  onMessagesAdded,
  onCleared,
  onOpenIslLesson,
}: AITutorScreenProps) {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(initialTopicId || topics[0]?.id || '');
  const [mode, setMode] = useState<'text_visual' | 'isl'>('text_visual');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const selectedTopic = topics.find((t) => t.id === selectedTopicId) || null;
  const selectedSubject = selectedTopic ? subjects.find((s) => s.id === selectedTopic.subjectId) : null;

  const matchingIslLesson = useMemo(() => {
    if (!selectedTopic) return null;
    if (selectedTopic.islLessonId) {
      return islLessons.find((l) => l.id === selectedTopic.islLessonId) || null;
    }
    const lower = `${selectedTopic.title} ${selectedSubject?.name || ''}`.toLowerCase();
    return islLessons.find((l) => lower.includes(l.subjectTag.toLowerCase().split(' ')[0])) || null;
  }, [selectedTopic, selectedSubject, islLessons]);

  const threadMessages = useMemo(
    () => messages.filter((m) => (selectedTopicId ? m.topicId === selectedTopicId : !m.topicId)),
    [messages, selectedTopicId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, sending]);

  async function sendQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError('');
    setInput('');
    setSending(true);
    try {
      const res = await api.askTutor({
        question: trimmed,
        mode,
        topicId: selectedTopic?.id || null,
        subjectId: selectedSubject?.id || null,
      });
      onMessagesAdded(res.userMessage, res.assistantMessage, res.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach AI Tutor.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  async function handleClear() {
    try {
      await api.clearTutor(selectedTopicId || undefined);
      onCleared(selectedTopicId || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear chat.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Context + Explanation Mode Switch */}
      <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <KokoMascot size="sm" className="rounded-xl border border-[#ece5ff]" />
          <div className="min-w-0 flex-1">
            <label htmlFor="tutor-topic" className="block text-xs font-medium text-[#6e648a] dark:text-[#a89dc9]">
              Current learning topic
            </label>
            <select
              id="tutor-topic"
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="mt-0.5 text-sm font-semibold text-[#2e1760] dark:text-white bg-transparent border-b border-[#dcd2fa] dark:border-[#3e3166] pb-0.5 pr-4 focus:outline-none max-w-full"
            >
              <option value="">Open Study Question</option>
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
        </div>

        {/* Two Explanation Modes Toggle */}
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-[#f2edff] dark:bg-[#271e42]" role="tablist" aria-label="Explanation mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'text_visual'}
              onClick={() => setMode('text_visual')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'text_visual'
                  ? 'bg-white dark:bg-[#3a2d61] text-[#2e1760] dark:text-white shadow-sm'
                  : 'text-[#645a80] dark:text-[#b4a9d4]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Text + Visual</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'isl'}
              onClick={() => setMode('isl')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'isl'
                  ? 'bg-white dark:bg-[#3a2d61] text-[#2e1760] dark:text-white shadow-sm'
                  : 'text-[#645a80] dark:text-[#b4a9d4]'
              }`}
            >
              <HandMetal className="w-3.5 h-3.5" />
              <span>Sign Language (ISL)</span>
            </button>
          </div>

          {threadMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear conversation"
              className="p-2.5 rounded-xl border border-[#e3dbf9] dark:border-[#362b57] text-[#6e648a] hover:text-[#b91c1c] cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ISL Mode Banner (honest availability indicator) */}
      {mode === 'isl' && (
        <div className="rounded-2xl bg-[#efeaff] dark:bg-[#271d45] border border-[#d6c8ff] dark:border-[#49377a] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {matchingIslLesson ? (
            <>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#2e1760] dark:text-white">
                  ISL Reference available: {matchingIslLesson.title}
                </p>
                <p className="text-xs text-[#554778] dark:text-[#c7bbe8] mt-0.5">
                  Synchronized Indian Sign Language captions &amp; vocabulary guide paired with Koko’s written visual replies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenIslLesson(matchingIslLesson.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6b3fd4] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open ISL Lesson</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <p className="text-xs sm:text-sm text-[#4a3975] dark:text-[#d5c9f5]">
              A verified Indian Sign Language (ISL) video is not yet available for this specific topic. Showing clear written visual explanations below — Koko does not substitute fake animated sign language.
            </p>
          )}
        </div>
      )}

      {/* Conversation Area */}
      <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {threadMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <KokoMascot size="lg" className="mb-4 border border-[#ece5ff]" />
              <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white">
                Hi! I’m Koko, your visual tutor
              </h2>
              <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1.5 max-w-md">
                Ask anything about <span className="font-semibold text-[#592eb5] dark:text-[#cbb9ff]">{selectedTopic?.title || 'your studies'}</span>. Every reply uses clear step-by-step visuals, examples, and tables.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && <KokoMascot size="xs" className="mt-1 border border-[#ece5ff]" />}
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3.5 text-sm leading-relaxed space-y-3 ${
                    msg.role === 'user'
                      ? 'bg-[#6b3fd4] text-white'
                      : 'bg-[#f7f4ff] dark:bg-[#251d3f] text-[#241c38] dark:text-[#efeaff] border border-[#e7dffb] dark:border-[#3a2e5e]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.visualSteps && msg.visualSteps.length > 0 && (
                    <ol className="space-y-2 pt-2 border-t border-[#e1d8fa] dark:border-[#3d3163]">
                      {msg.visualSteps.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-[#6b3fd4] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                            {s.step || idx + 1}
                          </span>
                          <div>
                            <span className="font-semibold text-[#2e1760] dark:text-white">{s.title}: </span>
                            <span className="text-[#4a3f6b] dark:text-[#d5cdee]">{s.detail}</span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  {msg.diagramTable && msg.diagramTable.headers.length > 0 && (
                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-xs border-collapse rounded-xl overflow-hidden bg-white dark:bg-[#1a142e]">
                        <thead>
                          <tr className="bg-[#efeaff] dark:bg-[#312554]">
                            {msg.diagramTable.headers.map((h, i) => (
                              <th key={i} className="text-left font-semibold px-3 py-2 border-b border-[#dfd6fa] dark:border-[#42346e]">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {msg.diagramTable.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-b last:border-b-0 border-[#f0ebff] dark:border-[#2e244b]">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-2 tabular-nums">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {msg.keyTakeaway && (
                    <p className="text-xs font-semibold text-[#4c269c] dark:text-[#cfc0ff] pt-2 border-t border-[#e1d8fa] dark:border-[#3d3163]">
                      Key takeaway: {msg.keyTakeaway}
                    </p>
                  )}

                  {msg.role === 'assistant' && msg.mode === 'isl' && (
                    <div className="pt-2">
                      {msg.islLessonId ? (
                        <button
                          type="button"
                          onClick={() => onOpenIslLesson(msg.islLessonId!)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6b3fd4] dark:text-[#c6b3ff] underline cursor-pointer"
                        >
                          <HandMetal className="w-3.5 h-3.5" />
                          <span>View matching ISL caption guide</span>
                        </button>
                      ) : (
                        <p className="text-[11px] text-[#6e648a] dark:text-[#a89dc9]">
                          No verified ISL video available for this question — showing written visual explanation.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-3">
              <KokoMascot size="xs" className="border border-[#ece5ff]" />
              <div className="rounded-2xl bg-[#f7f4ff] dark:bg-[#251d3f] border border-[#e7dffb] dark:border-[#3a2e5e] px-4 py-3 text-sm text-[#5c517a] dark:text-[#c4b8e6] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#6b3fd4]" />
                <span>Preparing visual explanation…</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested Prompts + Input */}
        <div className="border-t border-[#ece5ff] dark:border-[#322752] p-4 space-y-3 bg-[#fcfbff] dark:bg-[#201936] rounded-b-3xl">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={sending}
                onClick={() => sendQuestion(p)}
                className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] hover:border-[#6b3fd4] text-xs font-medium text-[#462390] dark:text-[#d8cbff] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#fda4af] font-medium">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question for Koko…"
              className="flex-1 px-4 py-3 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] text-sm text-[#1f1933] dark:text-white focus:border-[#6b3fd4] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send question"
              className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-50 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
