import { useState, type FormEvent } from 'react';
import { Eye, HandMetal, ImagePlus, Loader2, Upload } from 'lucide-react';
import { api } from '../api';
import type { ProgressSummary, Subject, Topic, VisualExplanation } from '../types';

interface VisualLearningScreenProps {
  subjects: Subject[];
  topics: Topic[];
  explanations: VisualExplanation[];
  onExplained: (item: VisualExplanation, progress: ProgressSummary) => void;
  onOpenIslLesson: (lessonId: string) => void;
}

export function VisualLearningScreen({
  subjects,
  topics,
  explanations,
  onExplained,
  onOpenIslLesson,
}: VisualLearningScreenProps) {
  const [selectedId, setSelectedId] = useState<string>(explanations[0]?.id || '');
  const [selectedLabelIdx, setSelectedLabelIdx] = useState<number>(0);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [topicId, setTopicId] = useState(topics[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(explanations.length === 0);

  const active = explanations.find((e) => e.id === selectedId) || explanations[0] || null;
  const activeComponent = active?.components[selectedLabelIdx] || active?.components[0] || null;

  async function handleExplain(e: FormEvent) {
    e.preventDefault();
    if (!imageFile) {
      setError('Please choose an image or diagram to explain.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('image', imageFile);
      if (question.trim()) fd.append('question', question.trim());
      if (topicId) {
        fd.append('topicId', topicId);
        const t = topics.find((item) => item.id === topicId);
        if (t) fd.append('subjectId', t.subjectId);
      }
      const res = await api.explainImage(fd);
      onExplained(res.visualExplanation, res.progress);
      setSelectedId(res.visualExplanation.id);
      setSelectedLabelIdx(0);
      setShowUploadForm(false);
      setImageFile(null);
      setPreviewUrl(null);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze image.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Visual Library */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white">
              Visual Library
            </h2>
            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-xs font-semibold cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{showUploadForm ? 'View Diagram' : 'Explain Image'}</span>
            </button>
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {explanations.map((item) => {
              const isSelected = !showUploadForm && active?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSelectedLabelIdx(0);
                    setShowUploadForm(false);
                  }}
                  className={`w-full text-left rounded-2xl border overflow-hidden transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#efeaff] dark:bg-[#2f2354] border-[#8057ec]'
                      : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#e8e1fb] dark:border-[#382d59] hover:border-[#b79ef6]'
                  }`}
                >
                  <div className="flex items-center gap-3 p-2.5">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-lg object-cover bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#2e1760] dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#6e648a] dark:text-[#a89dc9] tabular-nums">
                        {item.components.length} labelled parts
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right Interactive Stage OR Upload Form */}
      <section className="lg:col-span-8">
        {error && (
          <div role="alert" className="mb-4 rounded-2xl bg-[#fef2f2] dark:bg-[#3a1a22] border border-[#f8c7ce] dark:border-[#6f2c3c] px-4 py-3 text-sm text-[#991b1b] dark:text-[#fecdd3]">
            {error}
          </div>
        )}

        {showUploadForm ? (
          <form
            onSubmit={handleExplain}
            className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div>
              <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white">
                Upload an Image or Diagram
              </h2>
              <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
                Koko identifies visible parts, adds interactive numbered markers, and writes a step-by-step visual explanation.
              </p>
            </div>

            <label
              htmlFor="visual-image-input"
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#c6b3ff] dark:border-[#533f8f] bg-[#f8f6ff] dark:bg-[#231b3c] hover:bg-[#efeaff] p-8 text-center cursor-pointer overflow-hidden"
            >
              <input
                id="visual-image-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setImageFile(f);
                  if (f) {
                    setPreviewUrl(URL.createObjectURL(f));
                  }
                }}
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview of uploaded diagram"
                  className="max-h-56 rounded-xl object-contain"
                />
              ) : (
                <>
                  <Upload className="w-9 h-9 text-[#6b3fd4] mb-2" />
                  <p className="font-semibold text-sm text-[#2e1760] dark:text-white">
                    Choose PNG, JPG, or WEBP image
                  </p>
                  <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-1">
                    Textbook diagrams, charts, flowcharts, or handwritten sketches
                  </p>
                </>
              )}
            </label>

            <div>
              <label htmlFor="visual-topic" className="block text-sm font-medium mb-1.5">
                Link to Topic (optional)
              </label>
              <select
                id="visual-topic"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
              >
                <option value="">General Visual</option>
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

            <div>
              <label htmlFor="visual-question" className="block text-sm font-medium mb-1.5">
                What would you like Koko to explain? (optional)
              </label>
              <input
                id="visual-question"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. Label the parts and explain how energy flows"
                className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Analyzing Diagram…' : 'Explain Visually with AI'}</span>
            </button>
          </form>
        ) : !active ? (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] p-12 text-center">
            <Eye className="w-10 h-10 text-[#8057ec] mx-auto mb-3" />
            <p className="font-display font-semibold text-lg text-[#2e1760] dark:text-white">
              Upload a diagram to get started
            </p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-2xl text-[#2e1760] dark:text-white">
                  {active.title}
                </h2>
                <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-1">
                  Click any numbered marker on the diagram to inspect its role.
                </p>
              </div>
              {active.islLessonId && (
                <button
                  type="button"
                  onClick={() => onOpenIslLesson(active.islLessonId!)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#efeaff] dark:bg-[#2f2354] text-[#462390] dark:text-[#d8cbff] text-xs font-semibold cursor-pointer"
                >
                  <HandMetal className="w-4 h-4" />
                  <span>ISL Explanation</span>
                </button>
              )}
            </div>

            {/* Interactive Labelled Diagram */}
            <div className="relative rounded-2xl overflow-hidden border border-[#e5ddfb] dark:border-[#3a2e5e] bg-white">
              <img
                src={active.imageUrl}
                alt={active.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[420px] object-contain mx-auto block"
              />
              {active.components.map((comp, idx) => {
                const isSelected = idx === selectedLabelIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedLabelIdx(idx)}
                    style={{ left: `${comp.xPercent}%`, top: `${comp.yPercent}%` }}
                    aria-label={`Inspect ${comp.label}`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shadow-md border-2 transition-transform cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-[#6b3fd4] text-white border-white scale-110 z-10'
                        : 'bg-white text-[#2e1760] border-[#6b3fd4] hover:scale-105'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Active Marker Explanation */}
            {activeComponent && (
              <div className="rounded-2xl bg-[#efeaff] dark:bg-[#2b204d] border border-[#d6c8ff] dark:border-[#4b3880] p-4">
                <p className="text-xs font-semibold text-[#592eb5] dark:text-[#c9b7ff] tabular-nums">
                  Part {selectedLabelIdx + 1} of {active.components.length}
                </p>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mt-0.5">
                  {activeComponent.label}
                </h3>
                <p className="text-sm text-[#3c305e] dark:text-[#e3dcfa] mt-1">
                  {activeComponent.role}
                </p>
              </div>
            )}

            {/* Overview */}
            <section>
              <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                Visual Overview
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-[#453a66] dark:text-[#d8d0f2]">
                {active.summary}
              </p>
            </section>

            {/* Step-by-Step Guide */}
            {active.steps.length > 0 && (
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Step-by-Step Breakdown
                </h3>
                <ol className="space-y-2.5">
                  {active.steps.map((s, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className="w-6 h-6 rounded-full bg-[#6b3fd4] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {s.step || i + 1}
                      </span>
                      <div>
                        <span className="font-semibold text-[#2e1760] dark:text-white">{s.title}: </span>
                        <span className="text-[#4a3f6b] dark:text-[#d5cdee]">{s.detail}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Examples */}
            {active.examples.length > 0 && (
              <section className="pt-4 border-t border-[#ece5ff] dark:border-[#322752]">
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-2">
                  Related Examples
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#453a66] dark:text-[#d8d0f2]">
                  {active.examples.map((ex, i) => (
                    <li key={i}>{ex}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
