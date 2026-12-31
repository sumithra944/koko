import { useState, type FormEvent } from 'react';
import { CheckCircle2, FileText, Loader2, Upload } from 'lucide-react';
import { api } from '../api';
import type { StudyDocument, Subject, Topic } from '../types';

interface UploadScreenProps {
  subjects: Subject[];
  topics: Topic[];
  onUploaded: (doc: StudyDocument, subjects: Subject[], topics: Topic[], openTarget: 'reader' | 'notes') => void;
}

export function UploadScreen({ subjects, topics, onUploaded }: UploadScreenProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [topicId, setTopicId] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [openTarget, setOpenTarget] = useState<'reader' | 'notes'>('reader');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const matchingTopics = topics.filter((t) => t.subjectId === subjectId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Please choose a PDF, DOCX, TXT, or Markdown file.');
      return;
    }
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (title.trim()) fd.append('title', title.trim());
      if (newSubjectName.trim()) {
        fd.append('newSubjectName', newSubjectName.trim());
      } else if (subjectId) {
        fd.append('subjectId', subjectId);
      }
      if (newTopicTitle.trim()) {
        fd.append('newTopicTitle', newTopicTitle.trim());
      } else if (topicId) {
        fd.append('topicId', topicId);
      }

      const res = await api.uploadDocument(fd);
      onUploaded(res.document, res.subjects, res.topics, openTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm p-6 sm:p-8 space-y-6"
      >
        {/* File drop area */}
        <div>
          <label className="block text-sm font-semibold text-[#2e1760] dark:text-white mb-2">
            Study Material File
          </label>
          <label
            htmlFor="study-file-input"
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#c6b3ff] dark:border-[#533f8f] bg-[#f8f6ff] dark:bg-[#231b3c] hover:bg-[#efeaff] dark:hover:bg-[#2c214a] transition-colors px-6 py-10 text-center cursor-pointer"
          >
            <input
              id="study-file-input"
              type="file"
              accept=".pdf,.txt,.md,.docx,.csv"
              className="sr-only"
              onChange={(e) => {
                const chosen = e.target.files?.[0] || null;
                setFile(chosen);
                if (chosen && !title) {
                  setTitle(chosen.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '));
                }
              }}
            />
            {file ? (
              <>
                <CheckCircle2 className="w-10 h-10 text-[#177e63] dark:text-[#6fd9bb] mb-3" />
                <p className="font-semibold text-[#2e1760] dark:text-white">{file.name}</p>
                <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-1 tabular-nums">
                  {(file.size / 1024).toFixed(1)} KB · Click to replace file
                </p>
              </>
            ) : (
              <>
                <Upload className="w-10 h-10 text-[#6b3fd4] dark:text-[#b79ef6] mb-3" />
                <p className="font-semibold text-[#2e1760] dark:text-white">
                  Choose a PDF, DOCX, TXT, or Markdown file
                </p>
                <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-1">
                  Up to 12 MB · Text is extracted automatically for Smart Reader &amp; Notes Maker
                </p>
              </>
            )}
          </label>
        </div>

        <div>
          <label htmlFor="upload-title" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
            Material Title
          </label>
          <input
            id="upload-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Chapter 4 — Linked Lists"
            className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
          />
        </div>

        {/* Subject selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="upload-subject" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
              Subject
            </label>
            <select
              id="upload-subject"
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setTopicId('');
              }}
              className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="upload-new-subject" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
              Or create a new subject
            </label>
            <input
              id="upload-new-subject"
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="Optional new subject"
              className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
            />
          </div>
        </div>

        {/* Topic selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="upload-topic" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
              Existing Topic (optional)
            </label>
            <select
              id="upload-topic"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              disabled={Boolean(newSubjectName.trim())}
              className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white disabled:opacity-50"
            >
              <option value="">Select topic…</option>
              {matchingTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="upload-new-topic" className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-1.5">
              Or start a new topic
            </label>
            <input
              id="upload-new-topic"
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="e.g. Stacks & Queues"
              className="w-full px-4 py-3 rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
            />
          </div>
        </div>

        {/* Next action */}
        <div>
          <span className="block text-sm font-medium text-[#372d54] dark:text-[#ded7f5] mb-2">
            After uploading, open in
          </span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOpenTarget('reader')}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                openTarget === 'reader'
                  ? 'bg-[#efeaff] dark:bg-[#33265a] border-[#6b3fd4] text-[#462390] dark:text-white'
                  : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#dcd2fa] dark:border-[#3e3166] text-[#5c517a] dark:text-[#b4a9d4]'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Smart Reader</span>
            </button>
            <button
              type="button"
              onClick={() => setOpenTarget('notes')}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                openTarget === 'notes'
                  ? 'bg-[#efeaff] dark:bg-[#33265a] border-[#6b3fd4] text-[#462390] dark:text-white'
                  : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#dcd2fa] dark:border-[#3e3166] text-[#5c517a] dark:text-[#b4a9d4]'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Notes Maker</span>
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-[#fef2f2] dark:bg-[#3a1a22] border border-[#f8c7ce] dark:border-[#6f2c3c] px-4 py-3 text-sm text-[#991b1b] dark:text-[#fecdd3]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="w-full py-3.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
        >
          {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{uploading ? 'Extracting & Saving Material…' : 'Upload Material'}</span>
        </button>
      </form>
    </div>
  );
}
