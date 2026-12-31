import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HandMetal,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { api } from '../api';
import type { ISLLesson } from '../types';

interface ISLLibraryScreenProps {
  lessons: ISLLesson[];
  initialLessonId?: string | null;
  onLessonUpdated: (lesson: ISLLesson) => void;
}

export function ISLLibraryScreen({
  lessons,
  initialLessonId,
  onLessonUpdated,
}: ISLLibraryScreenProps) {
  const [selectedId, setSelectedId] = useState(initialLessonId || lessons[0]?.id || '');
  const [segmentIdx, setSegmentIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showAttach, setShowAttach] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [attaching, setAttaching] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  const active = lessons.find((l) => l.id === selectedId) || lessons[0] || null;
  const activeSegment = active?.segments[segmentIdx] || active?.segments[0] || null;

  useEffect(() => {
    if (initialLessonId) {
      setSelectedId(initialLessonId);
    }
  }, [initialLessonId]);

  useEffect(() => {
    setSegmentIdx(0);
    setPlaying(false);
    setFeedback('');
    setError('');
  }, [active?.id]);

  // Caption-guide synchronized timer when no video file is attached
  useEffect(() => {
    if (!playing || !active || active.videoUrl) return;
    const durMs = Math.max(2500, ((activeSegment?.durationSec || 20) * 1000) / (playbackSpeed * 4));
    const timer = window.setTimeout(() => {
      if (segmentIdx < active.segments.length - 1) {
        setSegmentIdx((idx) => idx + 1);
      } else {
        setPlaying(false);
      }
    }, durMs);
    return () => window.clearTimeout(timer);
  }, [playing, segmentIdx, active, activeSegment, playbackSpeed]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  function togglePlay() {
    if (active?.videoUrl && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setPlaying(true);
      } else {
        videoRef.current.pause();
        setPlaying(false);
      }
      return;
    }
    setPlaying((p) => !p);
  }

  function replay() {
    setSegmentIdx(0);
    if (active?.videoUrl && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play();
      setPlaying(true);
      return;
    }
    setPlaying(true);
  }

  async function handleAttachUrl(e: FormEvent) {
    e.preventDefault();
    if (!active || !videoUrlInput.trim()) return;
    setAttaching(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.attachIslVideo(active.id, { videoUrl: videoUrlInput.trim() });
      onLessonUpdated(res.lesson);
      setVideoUrlInput('');
      setShowAttach(false);
      setFeedback('Verified ISL video URL connected to this lesson.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not attach video.');
    } finally {
      setAttaching(false);
    }
  }

  async function handleUploadVideo(file: File) {
    if (!active) return;
    setAttaching(true);
    setError('');
    setFeedback('');
    try {
      const fd = new FormData();
      fd.append('video', file);
      const res = await api.attachIslVideo(active.id, fd);
      onLessonUpdated(res.lesson);
      setShowAttach(false);
      setFeedback('Verified ISL video uploaded and ready to play.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload video.');
    } finally {
      setAttaching(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Lesson Picker */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <HandMetal className="w-5 h-5 text-[#6b3fd4]" />
            <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white">
              Verified ISL Library
            </h2>
          </div>
          <p className="text-xs text-[#645a80] dark:text-[#b4a9d4] leading-relaxed">
            Initial curated reference library aligned with Indian Sign Language (ISL). Attach verified MP4/WebM instructor recordings to any lesson.
          </p>

          <div className="space-y-2.5 pt-2">
            {lessons.map((lesson) => {
              const isSelected = active?.id === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setSelectedId(lesson.id)}
                  className={`w-full text-left rounded-2xl border p-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#efeaff] dark:bg-[#2f2354] border-[#8057ec]'
                      : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#e8e1fb] dark:border-[#382d59] hover:border-[#b79ef6]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#592eb5] dark:text-[#c9b7ff]">
                    {lesson.subjectTag} · {lesson.durationLabel}
                  </p>
                  <p className="font-semibold text-sm text-[#2e1760] dark:text-white mt-0.5">
                    {lesson.title}
                  </p>
                  <p className="text-[11px] text-[#6e648a] dark:text-[#a89dc9] mt-1">
                    {lesson.videoUrl ? 'Verified video attached' : 'Caption guide ready'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Player & Synchronized Captions */}
      <section className="lg:col-span-8">
        {active && (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm overflow-hidden">
            {/* Visual Video Stage */}
            <div className="relative aspect-video bg-[#1f1636] overflow-hidden">
              {active.videoUrl ? (
                <video
                  ref={videoRef}
                  src={active.videoUrl}
                  controls
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  className="w-full h-full object-contain bg-black"
                >
                  <track kind="captions" label="English captions" default />
                </video>
              ) : (
                <>
                  <img
                    src={active.thumbnailUrl}
                    alt={`${active.title} Indian Sign Language educator reference frame`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                  {/* High-contrast scrim for clear synchronized captions */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#130c24]/95 via-[#130c24]/75 to-transparent p-5 sm:p-6 pt-16">
                    {activeSegment && (
                      <div className="max-w-2xl">
                        <p className="text-xs font-semibold tracking-wide text-[#d4c4ff] tabular-nums">
                          {activeSegment.timestampLabel} · ISL Gloss: {activeSegment.signGloss}
                        </p>
                        <p className="mt-1.5 text-base sm:text-xl font-medium text-white leading-snug">
                          {activeSegment.captionText}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Simple Accessible Playback Controls */}
            <div className="px-5 py-4 border-b border-[#ece5ff] dark:border-[#322752] bg-[#fcfbff] dark:bg-[#201936] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-semibold cursor-pointer"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{playing ? 'Pause' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={replay}
                  aria-label="Replay lesson"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  disabled={segmentIdx <= 0}
                  onClick={() => setSegmentIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous explanation segment"
                  className="p-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-[#462390] dark:text-[#d8cbff] tabular-nums px-1">
                  {segmentIdx + 1} / {active.segments.length}
                </span>
                <button
                  type="button"
                  disabled={segmentIdx >= active.segments.length - 1}
                  onClick={() => setSegmentIdx((i) => Math.min(active.segments.length - 1, i + 1))}
                  aria-label="Next explanation segment"
                  className="p-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Playback speed"
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] text-xs font-semibold tabular-nums"
                >
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowAttach((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#efeaff] dark:bg-[#2f2354] text-[#462390] dark:text-[#d8cbff] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Attach Verified Video</span>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {(feedback || error) && (
                <p
                  role={error ? 'alert' : 'status'}
                  className={`text-sm font-medium ${
                    error ? 'text-[#b91c1c] dark:text-[#fda4af]' : 'text-[#177e63] dark:text-[#6fd9bb]'
                  }`}
                >
                  {error || feedback}
                </p>
              )}

              {showAttach && (
                <div className="rounded-2xl bg-[#f7f4ff] dark:bg-[#251d3f] border border-[#dcd2fa] dark:border-[#3e3166] p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-[#2e1760] dark:text-white">
                    Attach a verified Indian Sign Language (MP4 / WebM) recording
                  </h3>
                  <form onSubmit={handleAttachUrl} className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Link2 className="w-4 h-4 text-[#7d7299] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={videoUrlInput}
                        onChange={(e) => setVideoUrlInput(e.target.value)}
                        placeholder="https://example.org/verified-isl-lesson.mp4"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={attaching}
                      className="px-4 py-2 rounded-xl bg-[#6b3fd4] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Save URL
                    </button>
                  </form>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4 text-[#6b3fd4]" />
                    <span>{attaching ? 'Uploading…' : 'Or upload local MP4 / WebM file'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadVideo(f);
                      }}
                    />
                  </label>
                </div>
              )}

              {/* Transparency & Reference Source */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-2xl text-[#2e1760] dark:text-white">
                    {active.title}
                  </h2>
                  <a
                    href={active.sourceReferenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6b3fd4] dark:text-[#c6b3ff] hover:underline"
                  >
                    <span>{active.sourceOrg}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-sm text-[#4f446e] dark:text-[#cec5ea] leading-relaxed">
                  {active.summary}
                </p>
                <p className="text-xs text-[#645a80] dark:text-[#b4a9d4] rounded-xl bg-[#faf8ff] dark:bg-[#241c3d] border border-[#ebe4ff] dark:border-[#392d5c] px-3.5 py-2.5">
                  {active.availabilityNote}
                </p>
              </div>

              {/* Synchronized Segment List */}
              <section>
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Synchronized Captions &amp; Sign Guide
                </h3>
                <div className="space-y-2.5">
                  {active.segments.map((seg, idx) => {
                    const current = idx === segmentIdx;
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => setSegmentIdx(idx)}
                        className={`w-full text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                          current
                            ? 'bg-[#efeaff] dark:bg-[#2f2354] border-[#8057ec]'
                            : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#e8e1fb] dark:border-[#382d59]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#592eb5] dark:text-[#c9b7ff] tabular-nums">
                          {seg.timestampLabel} · Gloss: {seg.signGloss}
                        </p>
                        <p className="text-sm font-medium text-[#2e1760] dark:text-white mt-1">
                          {seg.captionText}
                        </p>
                        <p className="text-xs text-[#645a80] dark:text-[#b4a9d4] mt-1">
                          Visual cue: {seg.visualCue}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Key Vocabulary */}
              <section className="pt-4 border-t border-[#ece5ff] dark:border-[#322752]">
                <h3 className="font-display font-bold text-lg text-[#2e1760] dark:text-white mb-3">
                  Key Sign Vocabulary Notes
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {active.keyVocabulary.map((v, i) => (
                    <div
                      key={i}
                      className="rounded-2xl bg-[#faf8ff] dark:bg-[#241c3d] border border-[#ebe4ff] dark:border-[#392d5c] p-3.5"
                    >
                      <p className="font-semibold text-sm text-[#2e1760] dark:text-white">{v.word}</p>
                      <p className="text-xs text-[#5c517a] dark:text-[#c4b8e6] mt-1">{v.visualNote}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
