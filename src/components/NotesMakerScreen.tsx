import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  FilePlus2,
  Loader2,
  MessageSquareText,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { ProgressSummary, StructuredNote, StudyDocument, Subject, Topic } from '../types';

interface NotesMakerScreenProps {
  subjects: Subject[];
  topics: Topic[];
  documents: StudyDocument[];
  notes: StructuredNote[];
  preselectedDocId?: string | null;
  preselectedTopicId?: string | null;
  onNoteCreated: (note: StructuredNote, topic: Topic, progress: ProgressSummary) => void;
  onNoteUpdated: (note: StructuredNote) => void;
  onNoteDeleted: (noteId: string, progress: ProgressSummary) => void;
  onOpenTutor: (topicId: string) => void;
  onOpenQuiz: (topicId: string) => void;
}

export function NotesMakerScreen({
  subjects,
  topics,
  documents,
  notes,
  preselectedDocId,
  preselectedTopicId,
  onNoteCreated,
  onNoteUpdated,
  onNoteDeleted,
  onOpenTutor,
  onOpenQuiz,
}: NotesMakerScreenProps) {
  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [activeNoteId, setActiveNoteId] = useState<string | null>(notes[0]?.id || null);
  const [showGenerator, setShowGenerator] = useState<boolean>(Boolean(preselectedDocId || notes.length === 0));

  // Generator form
  const preDoc = documents.find((d) => d.id === preselectedDocId);
  const preTopic = topics.find((t) => t.id === (preselectedTopicId || preDoc?.topicId));

  const [genSubjectId, setGenSubjectId] = useState(preDoc?.subjectId || preTopic?.subjectId || subjects[0]?.id || '');
  const [genTopicId, setGenTopicId] = useState(preTopic?.id || '');
  const [genNewTopicTitle, setGenNewTopicTitle] = useState('');
  const [genDocId, setGenDocId] = useState(preDoc?.id || '');
  const [genCustomText, setGenCustomText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Edit mode
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftIntro, setDraftIntro] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftKeyPoints, setDraftKeyPoints] = useState('');
  const [saving, setSaving] = useState(false);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t.title])), [topics]);

  const filteredNotes = useMemo(() => {
    if (filterSubjectId === 'all') return notes;
    return notes.filter((n) => n.subjectId === filterSubjectId);
  }, [notes, filterSubjectId]);

  const activeNote =
    notes.find((n) => n.id === activeNoteId) ||
    filteredNotes[0] ||
    null;

  useEffect(() => {
    if (preselectedDocId) {
      const doc = documents.find((d) => d.id === preselectedDocId);
      if (doc) {
        setGenDocId(doc.id);
        setGenSubjectId(doc.subjectId);
        if (doc.topicId) setGenTopicId(doc.topicId);
        setShowGenerator(true);
      }
    }
  }, [preselectedDocId, documents]);

  useEffect(() => {
    if (activeNote) {
      setDraftTitle(activeNote.title);
      setDraftIntro(activeNote.introduction);
      setDraftSummary(activeNote.summary);
      setDraftKeyPoints(activeNote.keyPoints.join('\n'));
      setEditing(false);
    }
  }, [activeNote?.id]);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!genSubjectId) {
      setError('Please select a subject.');
      return;
    }
    if (!genTopicId && genNewTopicTitle.trim().length < 2) {
      setError('Please select an existing topic or enter a new topic name.');
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const res = await api.generateNote({
        subjectId: genSubjectId,
        topicId: genTopicId || undefined,
        newTopicTitle: genNewTopicTitle.trim() || undefined,
        documentId: genDocId || undefined,
        customText: genCustomText.trim() || undefined,
      });
      onNoteCreated(res.note, res.topic, res.progress);
      setActiveNoteId(res.note.id);
      setShowGenerator(false);
      setGenNewTopicTitle('');
      setGenCustomText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate notes.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveEdit() {
    if (!activeNote) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.updateNote(activeNote.id, {
        title: draftTitle.trim() || activeNote.title,
        introduction: draftIntro.trim(),
        summary: draftSummary.trim(),
        keyPoints: draftKeyPoints
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      });
      onNoteUpdated(res.note);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save edits.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(noteId: string) {
    try {
      const res = await api.deleteNote(noteId);
      onNoteDeleted(noteId, res.progress);
      if (activeNoteId === noteId) {
        const remaining = notes.filter((n) => n.id !== noteId);
        setActiveNoteId(remaining[0]?.id || null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete note.');
    }
  }

  const originLabel = (origin: 'source' | 'ai_explanation') => (
    <span className="text-[11px] font-medium text-[#6e648a] dark:text-[#b4a9d4]">
      {origin === 'source' ? 'From uploaded source' : 'Additional AI explanation'}
    </span>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Saved Notes List */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white">
              Saved Notes
            </h2>
            <button
              type="button"
              onClick={() => setShowGenerator((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-xs font-semibold cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{showGenerator ? 'View Note' : 'New Note'}</span>
            </button>
          </div>

          <select
            aria-label="Filter notes by subject"
            value={filterSubjectId}
            onChange={(e) => setFilterSubjectId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] py-4">
                No notes saved in this subject yet.
              </p>
            ) : (
              filteredNotes.map((n) => {
                const selected = !showGenerator && activeNote?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setActiveNoteId(n.id);
                      setShowGenerator(false);
                    }}
                    className={`w-full text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#efeaff] dark:bg-[#2f2354] border-[#8057ec]'
                        : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#e8e1fb] dark:border-[#382d59] hover:border-[#b79ef6]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#592eb5] dark:text-[#c9b7ff]">
                      {subjectMap.get(n.subjectId) || 'General'} · {topicMap.get(n.topicId) || 'Topic'}
                    </p>
                    <p className="font-semibold text-sm text-[#2e1760] dark:text-white mt-0.5 line-clamp-2">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-[#6e648a] dark:text-[#a89dc9] mt-1 tabular-nums">
                      Updated {new Date(n.updatedAt).toLocaleDateString()}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Right Main Area: Generator OR Structured Note Reader/Editor */}
      <section className="lg:col-span-8">
        {error && (
          <div role="alert" className="mb-4 rounded-2xl bg-[#fef2f2] dark:bg-[#3a1a22] border border-[#f8c7ce] dark:border-[#6f2c3c] px-4 py-3 text-sm text-[#991b1b] dark:text-[#fecdd3]">
            {error}
          </div>
        )}

        {showGenerator ? (
          <form
            onSubmit={handleGenerate}
            className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#6b3fd4]" />
                <span>Generate Structured Notes</span>
              </h2>
              <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
                Koko clearly separates facts from your uploaded material from additional AI explanations so you always know the source.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="notes-subject" className="block text-sm font-medium mb-1.5">
                  Subject
                </label>
                <select
                  id="notes-subject"
                  value={genSubjectId}
                  onChange={(e) => {
                    setGenSubjectId(e.target.value);
                    setGenTopicId('');
                  }}
                  className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="notes-topic" className="block text-sm font-medium mb-1.5">
                  Existing Topic
                </label>
                <select
                  id="notes-topic"
                  value={genTopicId}
                  onChange={(e) => setGenTopicId(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
                >
                  <option value="">Create new topic below…</option>
                  {topics
                    .filter((t) => t.subjectId === genSubjectId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {!genTopicId && (
              <div>
                <label htmlFor="notes-new-topic" className="block text-sm font-medium mb-1.5">
                  New Topic Name
                </label>
                <input
                  id="notes-new-topic"
                  type="text"
                  value={genNewTopicTitle}
                  onChange={(e) => setGenNewTopicTitle(e.target.value)}
                  placeholder="e.g. Binary Search Trees"
                  className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
                />
              </div>
            )}

            <div>
              <label htmlFor="notes-doc" className="block text-sm font-medium mb-1.5">
                Source Document (recommended)
              </label>
              <select
                id="notes-doc"
                value={genDocId}
                onChange={(e) => setGenDocId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
              >
                <option value="">No uploaded document (generate study guide)</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>

            {!genDocId && (
              <div>
                <label htmlFor="notes-paste" className="block text-sm font-medium mb-1.5">
                  Or paste lesson text directly (optional)
                </label>
                <textarea
                  id="notes-paste"
                  rows={4}
                  value={genCustomText}
                  onChange={(e) => setGenCustomText(e.target.value)}
                  placeholder="Paste textbook notes or key paragraphs here…"
                  className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-sm"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{generating ? 'Generating Structured Notes…' : 'Generate Notes'}</span>
            </button>
          </form>
        ) : !activeNote ? (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-12 text-center">
            <BookOpen className="w-10 h-10 text-[#8057ec] mx-auto mb-3" />
            <p className="font-display font-semibold text-lg text-[#2e1760] dark:text-white">
              Select a saved note or create a new one
            </p>
          </div>
        ) : (
          <article className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm p-6 sm:p-8 space-y-7">
            {/* Note Header */}
            <header className="border-b border-[#ece5ff] dark:border-[#322752] pb-5 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#6b3fd4] dark:text-[#c6b3ff]">
                  {subjectMap.get(activeNote.subjectId) || 'General'} · {topicMap.get(activeNote.topicId) || 'Topic'}
                </p>
                {editing ? (
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="mt-2 w-full px-3 py-2 text-2xl font-display font-bold rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#8057ec]"
                  />
                ) : (
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#2e1760] dark:text-white mt-1">
                    {activeNote.title}
                  </h2>
                )}
                <p className="mt-2 text-xs text-[#645a80] dark:text-[#b4a9d4]">
                  {activeNote.sourceNotice}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {editing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#dcd2fa] dark:border-[#3e3166] text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveEdit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6b3fd4] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>{saving ? 'Saving…' : 'Save'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#f4f0ff] dark:bg-[#2a2047] text-[#462390] dark:text-[#d8cbff] text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(activeNote.id)}
                      aria-label="Delete note"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#f8c7ce] dark:border-[#6f2c3c] text-[#991b1b] dark:text-[#fecdd3] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            </header>

            {/* Quick next-step buttons connecting the continual learning loop */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenTutor(activeNote.topicId)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#efeaff] dark:bg-[#2c214d] text-[#462390] dark:text-[#d8cbff] text-xs font-semibold cursor-pointer"
              >
                <MessageSquareText className="w-4 h-4" />
                <span>Ask AI Tutor about this topic</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenQuiz(activeNote.topicId)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6b3fd4] text-white text-xs font-semibold cursor-pointer"
              >
                <span>Take Topic Quiz</span>
              </button>
            </div>

            {/* Introduction */}
            <section>
              <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                Introduction
              </h3>
              {editing ? (
                <textarea
                  rows={3}
                  value={draftIntro}
                  onChange={(e) => setDraftIntro(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-sm leading-relaxed"
                />
              ) : (
                <p className="text-base leading-relaxed text-[#3a3057] dark:text-[#dfd8f7]">
                  {activeNote.introduction}
                </p>
              )}
            </section>

            {/* Definitions */}
            {activeNote.definitions.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Definitions
                </h3>
                <div className="divide-y divide-[#ece5ff] dark:divide-[#322752] border-y border-[#ece5ff] dark:border-[#322752]">
                  {activeNote.definitions.map((d, i) => (
                    <div key={i} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#2e1760] dark:text-white">{d.term}: </span>
                        <span className="text-[#4a3f6b] dark:text-[#d5cdee]">{d.definition}</span>
                      </div>
                      <div className="shrink-0">{originLabel(d.origin)}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Important Concepts */}
            {activeNote.importantConcepts.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Important Concepts
                </h3>
                <div className="space-y-3">
                  {activeNote.importantConcepts.map((c, i) => (
                    <div key={i} className="rounded-2xl bg-[#faf8ff] dark:bg-[#241c3d] border border-[#ebe4ff] dark:border-[#392d5c] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <h4 className="font-semibold text-[#2e1760] dark:text-white">{c.heading}</h4>
                        {originLabel(c.origin)}
                      </div>
                      <p className="text-sm leading-relaxed text-[#4a3f6b] dark:text-[#d5cdee]">
                        {c.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Step-by-Step Explanations */}
            {activeNote.stepByStep.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Step-by-Step Explanation
                </h3>
                <ol className="space-y-3">
                  {activeNote.stepByStep.map((s, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#6b3fd4] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {s.step || i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-semibold text-[#2e1760] dark:text-white">{s.title}</h4>
                          {originLabel(s.origin)}
                        </div>
                        <p className="text-sm text-[#4a3f6b] dark:text-[#d5cdee] mt-0.5">{s.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Examples */}
            {activeNote.examples.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Examples
                </h3>
                <div className="space-y-3">
                  {activeNote.examples.map((ex, i) => (
                    <div key={i} className="rounded-2xl bg-[#f5f9ff] dark:bg-[#1c243d] border border-[#dce8ff] dark:border-[#2e3e6b] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <h4 className="font-semibold text-[#233a6b] dark:text-[#bfd3ff]">{ex.title}</h4>
                        {originLabel(ex.origin)}
                      </div>
                      <p className="text-sm text-[#35486e] dark:text-[#d6e2ff]">{ex.explanation}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Key Points */}
            <section>
              <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                Key Points
              </h3>
              {editing ? (
                <textarea
                  rows={4}
                  value={draftKeyPoints}
                  onChange={(e) => setDraftKeyPoints(e.target.value)}
                  placeholder="One key point per line…"
                  className="w-full p-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-sm"
                />
              ) : (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-base text-[#3a3057] dark:text-[#dfd8f7]">
                  {activeNote.keyPoints.map((kp, i) => (
                    <li key={i}>{kp}</li>
                  ))}
                </ul>
              )}
            </section>

            {/* Important Terms (unboxed inline typography) */}
            {activeNote.importantTerms.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                  Important Terms
                </h3>
                <p className="text-sm text-[#4f446e] dark:text-[#cec5ea] leading-relaxed">
                  {activeNote.importantTerms.join(' · ')}
                </p>
              </section>
            )}

            {/* Summary */}
            <section className="pt-4 border-t border-[#ece5ff] dark:border-[#322752]">
              <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                Summary
              </h3>
              {editing ? (
                <textarea
                  rows={3}
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-sm"
                />
              ) : (
                <p className="text-base leading-relaxed text-[#3a3057] dark:text-[#dfd8f7]">
                  {activeNote.summary}
                </p>
              )}
            </section>

            {/* Practice Questions */}
            {activeNote.practiceQuestions.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Practice Questions
                </h3>
                <div className="space-y-2.5">
                  {activeNote.practiceQuestions.map((pq, i) => (
                    <details
                      key={i}
                      className="rounded-2xl bg-[#faf8ff] dark:bg-[#241c3d] border border-[#ebe4ff] dark:border-[#392d5c] p-4"
                    >
                      <summary className="font-medium text-sm text-[#2e1760] dark:text-white cursor-pointer">
                        {i + 1}. {pq.question}
                      </summary>
                      <p className="mt-2 text-xs text-[#645a80] dark:text-[#b4a9d4]">
                        Hint: {pq.hint}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </article>
        )}
      </section>
    </div>
  );
}
