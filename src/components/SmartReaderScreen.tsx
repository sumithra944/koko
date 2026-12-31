import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  Highlighter,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api';
import type { StudyDocument, Subject } from '../types';

interface SmartReaderScreenProps {
  documents: StudyDocument[];
  subjects: Subject[];
  selectedDocId: string | null;
  fontSize: number;
  highContrast: boolean;
  onSelectDoc: (id: string) => void;
  onUpdateDocument: (doc: StudyDocument) => void;
  onDeleteDocument: (docId: string) => void;
  onChangeFontSize: (size: number) => void;
  onToggleContrast: () => void;
  onOpenUpload: () => void;
  onGenerateNotesForDoc: (doc: StudyDocument) => void;
}

const HL_STYLES = {
  lavender: 'bg-[#e7deff] dark:bg-[#3f2f73] border-[#b79ef6] dark:border-[#6e52bf]',
  amber: 'bg-[#fff0c2] dark:bg-[#4d3c16] border-[#e6be53] dark:border-[#9e7d26]',
  mint: 'bg-[#d4f5ea] dark:bg-[#19473a] border-[#66c2a2] dark:border-[#2e8569]',
};

export function SmartReaderScreen({
  documents,
  subjects,
  selectedDocId,
  fontSize,
  highContrast,
  onSelectDoc,
  onUpdateDocument,
  onDeleteDocument,
  onChangeFontSize,
  onToggleContrast,
  onOpenUpload,
  onGenerateNotesForDoc,
}: SmartReaderScreenProps) {
  const activeDoc = documents.find((d) => d.id === selectedDocId) || documents[0] || null;
  const [page, setPage] = useState<number>(activeDoc?.readingPage ?? 0);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightText, setHighlightText] = useState('');
  const [highlightNote, setHighlightNote] = useState('');
  const [highlightColor, setHighlightColor] = useState<'lavender' | 'amber' | 'mint'>('lavender');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savingPos, setSavingPos] = useState(false);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);

  useEffect(() => {
    if (activeDoc) {
      setPage(Math.min(Math.max(0, activeDoc.readingPage), Math.max(0, activeDoc.pageCount - 1)));
      setSearchQuery('');
      setStatusMsg('');
      setErrorMsg('');
    }
  }, [activeDoc?.id]);

  const currentPageText = activeDoc?.pages[page] || '';

  const matchingPages = useMemo(() => {
    if (!activeDoc || !searchQuery.trim()) return [];
    const needle = searchQuery.trim().toLowerCase();
    return activeDoc.pages
      .map((text, idx) => ({ idx, match: text.toLowerCase().includes(needle) }))
      .filter((x) => x.match)
      .map((x) => x.idx);
  }, [activeDoc, searchQuery]);

  async function savePosition(targetPage: number) {
    if (!activeDoc) return;
    setSavingPos(true);
    setErrorMsg('');
    try {
      const res = await api.updateDocumentPosition(activeDoc.id, targetPage);
      onUpdateDocument(res.document);
      setStatusMsg(`Saved position at page ${targetPage + 1} of ${activeDoc.pageCount}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save position.');
    } finally {
      setSavingPos(false);
    }
  }

  function handlePageChange(next: number) {
    if (!activeDoc) return;
    const clamped = Math.max(0, Math.min(activeDoc.pageCount - 1, next));
    setPage(clamped);
    void savePosition(clamped);
  }

  function captureSelection() {
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 3) {
      setHighlightText(sel.slice(0, 500));
      setStatusMsg('Captured selected text below. Click "Save Highlight" to store it.');
    } else {
      setStatusMsg('Select any text in the reader first, or type/paste a key sentence below.');
    }
  }

  async function handleAddHighlight() {
    if (!activeDoc) return;
    const cleaned = highlightText.trim();
    if (cleaned.length < 3) {
      setErrorMsg('Please select or enter at least 3 characters to highlight.');
      return;
    }
    setErrorMsg('');
    try {
      const res = await api.addHighlight(activeDoc.id, {
        pageIndex: page,
        text: cleaned,
        note: highlightNote.trim(),
        color: highlightColor,
      });
      onUpdateDocument(res.document);
      setHighlightText('');
      setHighlightNote('');
      setStatusMsg('Highlight saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save highlight.');
    }
  }

  async function handleDeleteHighlight(hlId: string) {
    if (!activeDoc) return;
    try {
      const res = await api.deleteHighlight(activeDoc.id, hlId);
      onUpdateDocument(res.document);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete highlight.');
    }
  }

  async function handleDeleteDoc(docId: string) {
    try {
      await api.deleteDocument(docId);
      onDeleteDocument(docId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove document.');
    }
  }

  function renderHighlightedParagraph(text: string, idx: number) {
    if (!searchQuery.trim()) {
      return (
        <p key={idx} className="mb-4 last:mb-0 leading-relaxed whitespace-pre-wrap">
          {text}
        </p>
      );
    }
    const needle = searchQuery.trim();
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return (
      <p key={idx} className="mb-4 last:mb-0 leading-relaxed whitespace-pre-wrap">
        {parts.map((part, i) =>
          part.toLowerCase() === needle.toLowerCase() ? (
            <mark key={i} className="bg-[#ffe78a] text-[#1f1933] rounded px-0.5">
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Library Rail */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white">
              Study Library
            </h2>
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>

          {documents.length === 0 ? (
            <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] py-4">
              No study documents yet. Upload a PDF, DOCX, or TXT file to begin reading.
            </p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {documents.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`rounded-2xl border p-3.5 transition-colors flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-[#efeaff] dark:bg-[#2f2354] border-[#8057ec]'
                        : 'bg-[#faf9ff] dark:bg-[#241c3d] border-[#e8e1fb] dark:border-[#382d59] hover:border-[#b79ef6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDoc(doc.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#6b3fd4] dark:text-[#c6b3ff] shrink-0" />
                        <span className="font-semibold text-sm text-[#2e1760] dark:text-white truncate">
                          {doc.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-1 tabular-nums">
                        {subjectMap.get(doc.subjectId) || 'General'} · Page {doc.readingPage + 1}/{doc.pageCount}
                        {doc.highlights.length > 0 ? ` · ${doc.highlights.length} highlight${doc.highlights.length === 1 ? '' : 's'}` : ''}
                      </p>
                    </button>
                    {doc.sourceKind === 'upload' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc.id)}
                        aria-label={`Delete ${doc.title}`}
                        className="p-1.5 rounded-lg text-[#7d7299] hover:text-[#b91c1c] hover:bg-[#fee2e2] dark:hover:bg-[#3f1f27] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Highlights panel for active doc */}
        {activeDoc && (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2e1760] dark:text-white flex items-center gap-2">
                <Highlighter className="w-4 h-4 text-[#6b3fd4]" />
                <span>Highlights</span>
              </h2>
              <button
                type="button"
                onClick={captureSelection}
                className="text-xs font-semibold text-[#6b3fd4] dark:text-[#c6b3ff] hover:underline cursor-pointer"
              >
                Use selected text
              </button>
            </div>

            <div className="space-y-2.5">
              <textarea
                rows={2}
                value={highlightText}
                onChange={(e) => setHighlightText(e.target.value)}
                placeholder="Paste or select a key sentence to save…"
                className="w-full px-3 py-2 text-sm rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
              />
              <input
                type="text"
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                placeholder="Optional study note…"
                className="w-full px-3 py-2 text-sm rounded-xl bg-[#faf9ff] dark:bg-[#241c3d] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {(['lavender', 'amber', 'mint'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setHighlightColor(c)}
                      aria-label={`Highlight color ${c}`}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${HL_STYLES[c]} ${
                        highlightColor === c ? 'ring-2 ring-[#6b3fd4] ring-offset-1' : ''
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleAddHighlight}
                  className="px-3.5 py-1.5 rounded-lg bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Highlight
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1 pt-2 border-t border-[#ece5ff] dark:border-[#322752]">
              {activeDoc.highlights.length === 0 ? (
                <p className="text-xs text-[#6e648a] dark:text-[#a89dc9]">
                  No highlights yet for this document.
                </p>
              ) : (
                activeDoc.highlights.map((hl) => (
                  <div key={hl.id} className={`rounded-xl border p-3 text-xs ${HL_STYLES[hl.color]}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[#1f1933] dark:text-white leading-relaxed">&ldquo;{hl.text}&rdquo;</p>
                      <button
                        type="button"
                        onClick={() => handleDeleteHighlight(hl.id)}
                        aria-label="Delete highlight"
                        className="text-[#5c517a] hover:text-[#b91c1c] shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {hl.note && (
                      <p className="mt-1.5 font-medium text-[#3f345c] dark:text-[#e6defc]">Note: {hl.note}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePageChange(hl.pageIndex)}
                      className="mt-1.5 text-[11px] font-semibold text-[#4c269c] dark:text-[#d8cbff] underline cursor-pointer tabular-nums"
                    >
                      Jump to page {hl.pageIndex + 1}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Right Reading Surface */}
      <section className="lg:col-span-8">
        {!activeDoc ? (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] p-12 text-center shadow-sm">
            <FileText className="w-12 h-12 text-[#8057ec] mx-auto mb-3" />
            <h2 className="font-display font-bold text-xl text-[#2e1760] dark:text-white">
              Open a study document
            </h2>
            <p className="text-sm text-[#645a80] dark:text-[#b4a9d4] mt-2 max-w-md mx-auto">
              Upload a PDF, Word document, or text file to read with clear spacing, search, highlights, and saved reading positions.
            </p>
            <button
              type="button"
              onClick={onOpenUpload}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] text-white text-sm font-semibold cursor-pointer"
            >
              Upload Study Material
            </button>
          </div>
        ) : (
          <div className="rounded-3xl bg-white dark:bg-[#1c1630] border border-[#e6defc] dark:border-[#322752] shadow-sm overflow-hidden">
            {/* Reader Toolbar */}
            <div className="p-4 sm:p-5 border-b border-[#ece5ff] dark:border-[#322752] space-y-3 bg-[#fcfbff] dark:bg-[#201936]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-lg sm:text-xl text-[#2e1760] dark:text-white truncate">
                    {activeDoc.title}
                  </h2>
                  <p className="text-xs text-[#6e648a] dark:text-[#a89dc9] mt-0.5 tabular-nums">
                    {subjectMap.get(activeDoc.subjectId) || 'General'} · {activeDoc.fileName} · {activeDoc.pageCount} page{activeDoc.pageCount === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onGenerateNotesForDoc(activeDoc)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#efeaff] dark:bg-[#312459] hover:bg-[#e1d5ff] text-[#4c269c] dark:text-[#ded2ff] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Notes</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-[#7d7299] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search within material…"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] text-[#1f1933] dark:text-white"
                  />
                </div>

                {/* Font size controls */}
                <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] p-1">
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.max(14, fontSize - 2))}
                    aria-label="Decrease font size"
                    className="p-1.5 rounded-lg hover:bg-[#efeaff] dark:hover:bg-[#2f2354] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold px-2 tabular-nums">{fontSize}px</span>
                  <button
                    type="button"
                    onClick={() => onChangeFontSize(Math.min(24, fontSize + 2))}
                    aria-label="Increase font size"
                    className="p-1.5 rounded-lg hover:bg-[#efeaff] dark:hover:bg-[#2f2354] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleContrast}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    highContrast
                      ? 'bg-[#2e1760] text-white border-[#2e1760]'
                      : 'bg-white dark:bg-[#19132a] border-[#dcd2fa] dark:border-[#3e3166] text-[#3a2a68] dark:text-[#ded7f5]'
                  }`}
                >
                  {highContrast ? 'High Contrast: On' : 'High Contrast'}
                </button>

                <button
                  type="button"
                  disabled={savingPos}
                  onClick={() => savePosition(page)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] hover:border-[#6b3fd4] text-xs font-semibold text-[#3a2a68] dark:text-[#ded7f5] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save Position</span>
                </button>
              </div>

              {searchQuery.trim() && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5c517a] dark:text-[#c4b8e6]">
                  <span>
                    {matchingPages.length === 0
                      ? 'No matches found in this document.'
                      : `Matches on page${matchingPages.length === 1 ? '' : 's'}:`}
                  </span>
                  {matchingPages.map((pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setPage(pIdx)}
                      className={`px-2 py-0.5 rounded font-semibold tabular-nums cursor-pointer ${
                        page === pIdx
                          ? 'bg-[#6b3fd4] text-white'
                          : 'bg-[#efeaff] dark:bg-[#2f2354] text-[#462390] dark:text-[#d8cbff]'
                      }`}
                    >
                      {pIdx + 1}
                    </button>
                  ))}
                </div>
              )}

              {(statusMsg || errorMsg) && (
                <p
                  role={errorMsg ? 'alert' : 'status'}
                  className={`text-xs font-medium ${
                    errorMsg ? 'text-[#b91c1c] dark:text-[#fda4af]' : 'text-[#177e63] dark:text-[#6fd9bb]'
                  }`}
                >
                  {errorMsg || statusMsg}
                </p>
              )}
            </div>

            {/* Clear High-Legibility Document Text */}
            <div
              className={`p-6 sm:p-10 min-h-[380px] ${
                highContrast
                  ? 'bg-white text-[#090514] dark:bg-[#07050f] dark:text-white'
                  : 'bg-white dark:bg-[#1c1630] text-[#241c38] dark:text-[#efeaff]'
              }`}
              style={{ fontSize: `${fontSize}px`, maxWidth: '75ch', marginInline: 'auto' }}
            >
              {currentPageText
                .split(/\n\n+/)
                .map((para, i) => renderHighlightedParagraph(para, i))}
            </div>

            {/* Visual Page Navigation */}
            <div className="px-5 py-4 border-t border-[#ece5ff] dark:border-[#322752] bg-[#fcfbff] dark:bg-[#201936] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={page <= 0}
                onClick={() => handlePageChange(page - 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#19132a] border border-[#dcd2fa] dark:border-[#3e3166] disabled:opacity-40 text-sm font-medium cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <span className="text-sm font-semibold text-[#3a2a68] dark:text-[#d8cbff] tabular-nums">
                Page {page + 1} of {activeDoc.pageCount}
              </span>

              <button
                type="button"
                disabled={page >= activeDoc.pageCount - 1}
                onClick={() => handlePageChange(page + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6b3fd4] hover:bg-[#592eb5] disabled:opacity-40 text-white text-sm font-medium cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
