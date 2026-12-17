import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  ListChecks,
  PenTool,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ThesisSection,
  ThesisSectionStatus,
  ThesisTextData,
} from '../../types';
import { createId, formatShortDate, todayISO } from '../../utils';
import {
  deleteThesisPdf,
  loadThesisPdf,
  PdfStorageMode,
  saveThesisPdf,
} from '../../pdfStorage';

interface ThesisTextViewProps {
  thesisTitle: string;
  thesisText: ThesisTextData;
  onChange: (next: ThesisTextData) => void;
}

type StudioTab = 'write' | 'blueprint' | 'pdf';

const SECTION_STATUS_META: Record<
  ThesisSectionStatus,
  { label: string; dot: string; bg: string; text: string }
> = {
  'not-started': {
    label: 'Not Started',
    dot: '#9A9890',
    bg: '#F3F2EE',
    text: '#5E5C57',
  },
  outline: {
    label: 'Outline',
    dot: '#775982',
    bg: '#F5F0F7',
    text: '#5D4367',
  },
  drafting: {
    label: 'Drafting',
    dot: '#B47B2B',
    bg: '#FBF5EA',
    text: '#8D5E1E',
  },
  review: {
    label: 'In Review',
    dot: '#4C6882',
    bg: '#EEF3F7',
    text: '#39526A',
  },
  final: {
    label: 'Final',
    dot: '#4E8561',
    bg: '#EFF5F1',
    text: '#3D5E4A',
  },
};

const STATUS_OPTIONS: ThesisSectionStatus[] = [
  'not-started',
  'outline',
  'drafting',
  'review',
  'final',
];

export const DEFAULT_THESIS_TEXT: ThesisTextData = {
  overallPlan:
    'Overall thesis goals, formatting requirements, committee expectations, and narrative arc across chapters...',
  pdfMeta: null,
  sections: [
    {
      id: 'sec-abstract',
      title: 'Abstract',
      status: 'not-started',
      targetWords: 300,
      requirements:
        '- Problem statement (1-2 sentences)\n- Core methodology / approach\n- Key quantitative findings\n- Main contribution & impact',
      content: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sec-intro',
      title: '1. Introduction',
      status: 'outline',
      targetWords: 1500,
      requirements:
        '- Motivation and real-world context\n- Research gap & problem formulation\n- Explicit Research Questions (RQ1, RQ2, ...)\n- Summary of contributions & thesis roadmap',
      content: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sec-lit',
      title: '2. Background & Literature Review',
      status: 'outline',
      targetWords: 3000,
      requirements:
        '- Foundational definitions & notation\n- Taxonomy of prior approaches\n- Comparison table of key baselines\n- Clear positioning of how this thesis differs',
      content: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sec-method',
      title: '3. Methodology',
      status: 'not-started',
      targetWords: 2500,
      requirements:
        '- System / model architecture diagram\n- Mathematical formulation & algorithmic steps\n- Design choices & justifications\n- Implementation details',
      content: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sec-results',
      title: '4. Experiments & Results',
      status: 'not-started',
      targetWords: 2500,
      requirements:
        '- Datasets, splits, and evaluation metrics\n- Baselines & hardware setup\n- Main results table + ablations\n- Qualitative error analysis',
      content: '',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'sec-conclusion',
      title: '5. Discussion & Conclusion',
      status: 'not-started',
      targetWords: 1200,
      requirements:
        '- Direct answers to each Research Question\n- Limitations & threats to validity\n- Future work directions\n- Closing takeaway',
      content: '',
      updatedAt: new Date().toISOString(),
    },
  ],
};

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ThesisTextView: React.FC<ThesisTextViewProps> = ({
  thesisTitle,
  thesisText,
  onChange,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('write');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    thesisText.sections[0]?.id ?? null
  );
  const [showRequirementsPeek, setShowRequirementsPeek] = useState(true);

  // PDF storage state (local disk in dev, IndexedDB fallback on static hosting)
  const [pdfExists, setPdfExists] = useState<boolean>(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfStorageMode, setPdfStorageMode] = useState<PdfStorageMode>('disk');
  const [pdfUploading, setPdfUploading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const setActivePdfUrl = (url: string | null, isObjectUrl: boolean) => {
    if (objectUrlRef.current && objectUrlRef.current !== url) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (url && isObjectUrl) {
      objectUrlRef.current = url;
    }
    setPdfUrl(url);
  };

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!thesisText.sections.some((s) => s.id === selectedSectionId)) {
      setSelectedSectionId(thesisText.sections[0]?.id ?? null);
    }
  }, [thesisText.sections, selectedSectionId]);

  // Load stored PDF metadata & URL (local disk in dev, IndexedDB on static hosting)
  useEffect(() => {
    let cancelled = false;
    async function checkPdf() {
      const result = await loadThesisPdf();
      if (cancelled) {
        if (result.isObjectUrl && result.url) URL.revokeObjectURL(result.url);
        return;
      }
      setPdfStorageMode(result.mode);
      setPdfExists(result.exists);
      setActivePdfUrl(result.url, result.isObjectUrl);
      if (result.exists && result.meta && !thesisText.pdfMeta) {
        onChange({
          ...thesisText,
          pdfMeta: result.meta,
        });
      }
    }
    checkPdf();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSection =
    thesisText.sections.find((s) => s.id === selectedSectionId) ?? null;

  const manuscriptStats = useMemo(() => {
    let totalWords = 0;
    let totalTarget = 0;
    let finalCount = 0;
    for (const s of thesisText.sections) {
      totalWords += countWords(s.content);
      totalTarget += Math.max(0, s.targetWords || 0);
      if (s.status === 'final') finalCount += 1;
    }
    const pct = totalTarget > 0 ? Math.min(100, Math.round((totalWords / totalTarget) * 100)) : 0;
    return { totalWords, totalTarget, finalCount, pct };
  }, [thesisText.sections]);

  const updateSection = (updated: ThesisSection) => {
    onChange({
      ...thesisText,
      sections: thesisText.sections.map((s) => (s.id === updated.id ? updated : s)),
    });
  };

  const addSection = () => {
    const nextNum = thesisText.sections.length + 1;
    const created: ThesisSection = {
      id: createId('sec'),
      title: `Section ${nextNum}`,
      status: 'not-started',
      targetWords: 1000,
      requirements: '- Key points to cover in this section\n- Figures / tables to include',
      content: '',
      updatedAt: new Date().toISOString(),
    };
    onChange({
      ...thesisText,
      sections: [...thesisText.sections, created],
    });
    setSelectedSectionId(created.id);
  };

  const deleteSection = (id: string) => {
    onChange({
      ...thesisText,
      sections: thesisText.sections.filter((s) => s.id !== id),
    });
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= thesisText.sections.length) return;
    const next = [...thesisText.sections];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onChange({ ...thesisText, sections: next });
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfError(null);
    setPdfUploading(true);
    try {
      const saved = await saveThesisPdf(file);
      setPdfStorageMode(saved.mode);
      setPdfExists(saved.exists);
      setActivePdfUrl(saved.url, saved.isObjectUrl);
      if (saved.meta) {
        onChange({
          ...thesisText,
          pdfMeta: {
            ...saved.meta,
            notes: thesisText.pdfMeta?.notes ?? '',
          },
        });
      }
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setPdfUploading(false);
      e.target.value = '';
    }
  };

  const handleDeletePdf = async () => {
    try {
      await deleteThesisPdf();
      setPdfExists(false);
      setActivePdfUrl(null, false);
      onChange({ ...thesisText, pdfMeta: null });
    } catch {
      // Ignore
    }
  };

  const handleExportManuscript = () => {
    const lines: string[] = [`# ${thesisTitle}`, ''];
    for (const sec of thesisText.sections) {
      lines.push(`## ${sec.title}`);
      lines.push('');
      lines.push(sec.content.trim() || '_[Section draft pending]_');
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thesis-draft-${todayISO()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#8A8882] mb-1">
            Manuscript Studio
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.015em] text-[#1A1A18]">
            Thesis Text
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="text-xs text-[#6E6D68] bg-white border border-[#E7E5DF] rounded-lg px-3 py-1.5 tabular-nums">
            <span className="font-semibold text-[#1A1A18]">
              {manuscriptStats.totalWords.toLocaleString()}
            </span>{' '}
            / {manuscriptStats.totalTarget.toLocaleString()} words ({manuscriptStats.pct}%)
          </div>
          <button
            type="button"
            onClick={handleExportManuscript}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#4A4945] hover:text-[#1A1A18] hover:border-[#CFCBC2] transition-colors"
          >
            <Download size={13} />
            <span>Export Draft</span>
          </button>
        </div>
      </div>

      {/* Studio Sub-Navigation Tabs */}
      <div className="inline-flex items-center rounded-xl bg-[#EFECE6] p-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('write')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-colors ${
            activeTab === 'write'
              ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
              : 'text-[#6E6D68] hover:text-[#1A1A18]'
          }`}
        >
          <PenTool size={13} />
          <span>Write Sections</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('blueprint')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-colors ${
            activeTab === 'blueprint'
              ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
              : 'text-[#6E6D68] hover:text-[#1A1A18]'
          }`}
        >
          <ListChecks size={13} />
          <span>Section Blueprint</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pdf')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-colors ${
            activeTab === 'pdf'
              ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
              : 'text-[#6E6D68] hover:text-[#1A1A18]'
          }`}
        >
          <FileText size={13} />
          <span>Current Draft PDF</span>
          {pdfExists && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#4E8561] inline-block" />
          )}
        </button>
      </div>

      {/* TAB 1: WRITE SECTIONS */}
      {activeTab === 'write' && (
        <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-250px)]">
          {/* Left Section Rail */}
          <div className="w-full lg:w-[270px] shrink-0 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#7A7872]">
                {thesisText.sections.length} sections
              </span>
              <button
                type="button"
                onClick={addSection}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F]"
              >
                <Plus size={12} />
                <span>Add Section</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {thesisText.sections.map((sec, idx) => {
                const isSelected = sec.id === activeSection?.id;
                const words = countWords(sec.content);
                const pct =
                  sec.targetWords > 0
                    ? Math.min(100, Math.round((words / sec.targetWords) * 100))
                    : 0;
                const sm = SECTION_STATUS_META[sec.status];

                return (
                  <div
                    key={sec.id}
                    onClick={() => setSelectedSectionId(sec.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedSectionId(sec.id);
                    }}
                    className={`group p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#1A1A18]/25 shadow-sm'
                        : 'bg-white/60 border-[#ECEAE4] hover:bg-white hover:border-[#D9D6CE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: sm.dot }}
                          title={sm.label}
                        />
                        <span className="text-[13px] font-medium text-[#1A1A18] truncate">
                          {sec.title || 'Untitled Section'}
                        </span>
                      </div>
                      <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="p-0.5 rounded text-[#8A8882] hover:text-[#1A1A18] disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(idx, 1);
                          }}
                          disabled={idx === thesisText.sections.length - 1}
                          className="p-0.5 rounded text-[#8A8882] hover:text-[#1A1A18] disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown size={11} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10.5px] text-[#8A8882] tabular-nums">
                      <span>{sm.label}</span>
                      <span>
                        {words.toLocaleString()} / {sec.targetWords.toLocaleString()} w
                      </span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-[#F0EEE8] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: sm.dot }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Writing Canvas */}
          <div className="flex-1 min-w-0">
            {activeSection ? (
              <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                {/* Section Header */}
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateSection({
                        ...activeSection,
                        title: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    placeholder="Section Title"
                    className="flex-1 min-w-[200px] font-serif text-2xl font-medium text-[#1A1A18] placeholder:text-[#BDBBB4] focus:outline-none bg-transparent"
                  />

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <select
                      value={activeSection.status}
                      onChange={(e) =>
                        updateSection({
                          ...activeSection,
                          status: e.target.value as ThesisSectionStatus,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-medium text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {SECTION_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#6E6D68]">
                      <span>Goal:</span>
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={activeSection.targetWords}
                        onChange={(e) =>
                          updateSection({
                            ...activeSection,
                            targetWords: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="w-16 bg-transparent text-[#1A1A18] font-medium focus:outline-none tabular-nums"
                      />
                      <span>w</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowRequirementsPeek((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        showRequirementsPeek
                          ? 'bg-[#FAF9F6] border-[#1A1A18] text-[#1A1A18]'
                          : 'bg-white border-[#E5E3DC] text-[#6E6D68]'
                      }`}
                    >
                      Blueprint
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteSection(activeSection.id)}
                      title="Delete section"
                      className="p-1.5 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Collapsible Section Requirements Peek */}
                {showRequirementsPeek && (
                  <div className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#8A8882]">
                      <span>What this section should have</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('blueprint')}
                        className="text-[#4C6882] hover:underline normal-case tracking-normal font-medium"
                      >
                        Edit in Blueprint
                      </button>
                    </div>
                    <p className="text-xs text-[#5C5B56] whitespace-pre-wrap leading-relaxed">
                      {activeSection.requirements || 'No section requirements listed yet.'}
                    </p>
                  </div>
                )}

                {/* Main Text Editor */}
                <textarea
                  value={activeSection.content}
                  onChange={(e) =>
                    updateSection({
                      ...activeSection,
                      content: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="Write your thesis section text here..."
                  className="w-full min-h-[460px] resize-y rounded-xl border border-[#ECEAE4] bg-[#FCFBF9] p-5 text-[15px] leading-[1.85] text-[#1F1F1D] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#D4D2CA] transition-colors font-serif"
                />

                {/* Bottom Writing Stats */}
                <div className="flex items-center justify-between text-xs text-[#8A8882] pt-1">
                  <div className="flex items-center gap-4 tabular-nums">
                    <span>
                      <strong className="text-[#1A1A18]">
                        {countWords(activeSection.content).toLocaleString()}
                      </strong>{' '}
                      words
                    </span>
                    <span>{activeSection.content.length.toLocaleString()} characters</span>
                    <span>
                      ~{Math.max(1, Math.ceil(countWords(activeSection.content) / 220))} min read
                    </span>
                  </div>
                  <span>Updated {formatShortDate(activeSection.updatedAt)}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DFDDD6] bg-white/50 p-10 text-center text-sm text-[#8A8882]">
                Add a section to start writing your thesis.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SECTION BLUEPRINT (DRAFTING PLAN) */}
      {activeTab === 'blueprint' && (
        <div className="space-y-6">
          {/* Overall Thesis Blueprint */}
          <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <BookMarked size={14} className="text-[#6E6D68]" />
              <h2 className="text-sm font-semibold text-[#1A1A18]">
                Overall Thesis Drafting Notes & Structure Plan
              </h2>
            </div>
            <textarea
              value={thesisText.overallPlan}
              onChange={(e) => onChange({ ...thesisText, overallPlan: e.target.value })}
              rows={4}
              placeholder="Global thesis guidelines, page limits, LaTeX/formatting rules, target submission structure..."
              className="w-full rounded-xl border border-[#E7E5DF] bg-[#FAF9F6] p-3.5 text-sm leading-relaxed text-[#262623] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] resize-y"
            />
          </section>

          {/* Per-Section Blueprints */}
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-[#8A8882]">
              Section-by-Section Requirements ({thesisText.sections.length})
            </h2>
            <button
              type="button"
              onClick={addSection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F]"
            >
              <Plus size={12} />
              <span>Add Section</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {thesisText.sections.map((sec) => {
              const sm = SECTION_STATUS_META[sec.status];
              const words = countWords(sec.content);
              return (
                <div
                  key={sec.id}
                  className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) =>
                        updateSection({
                          ...sec,
                          title: e.target.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="flex-1 min-w-0 font-serif text-lg font-medium text-[#1A1A18] bg-transparent focus:outline-none"
                    />
                    <span
                      className="text-[10.5px] font-medium px-2 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: sm.bg, color: sm.text }}
                    >
                      {sm.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#7A7872]">
                    <label className="inline-flex items-center gap-1.5">
                      <span>Target words:</span>
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={sec.targetWords}
                        onChange={(e) =>
                          updateSection({
                            ...sec,
                            targetWords: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="w-20 rounded border border-[#E5E3DC] bg-[#FAF9F6] px-2 py-0.5 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                      />
                    </label>
                    <span className="tabular-nums">Written: {words.toLocaleString()} w</span>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1">
                      What this section should have
                    </label>
                    <textarea
                      value={sec.requirements}
                      onChange={(e) =>
                        updateSection({
                          ...sec,
                          requirements: e.target.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      rows={5}
                      placeholder="Key arguments, figures, tables, citations, and checklist items..."
                      className="w-full rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3 text-xs leading-relaxed text-[#262623] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] resize-y"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      className="text-xs text-[#9A9890] hover:text-[#B54635]"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSectionId(sec.id);
                        setActiveTab('write');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1A1A18] hover:opacity-75"
                    >
                      <PenTool size={11} />
                      <span>Write this section →</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CURRENT DRAFT PDF */}
      {activeTab === 'pdf' && (
        <div className="space-y-5">
          {/* Upload / Metadata Bar */}
          <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FBF0EC] border border-[#EED5CD] text-[#B55B42] flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#1A1A18] truncate">
                  {pdfExists && thesisText.pdfMeta
                    ? thesisText.pdfMeta.fileName
                    : 'No Current Draft PDF Uploaded'}
                </div>
                <div className="text-xs text-[#8A8882] mt-0.5">
                  {pdfExists && thesisText.pdfMeta
                    ? `${formatBytes(thesisText.pdfMeta.sizeBytes)} · ${
                        pdfStorageMode === 'disk'
                          ? 'Saved on disk (data/thesis-draft.pdf)'
                          : 'Saved locally in browser (IndexedDB)'
                      } · Uploaded ${formatShortDate(thesisText.pdfMeta.uploadedAt)}`
                    : pdfStorageMode === 'disk'
                      ? 'Upload your compiled thesis PDF — stored persistently on disk in data/thesis-draft.pdf'
                      : 'Upload your compiled thesis PDF — stored privately in your browser (IndexedDB)'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F] cursor-pointer transition-colors">
                <FileUp size={13} />
                <span>
                  {pdfUploading
                    ? 'Uploading...'
                    : pdfExists
                      ? 'Replace PDF'
                      : 'Upload PDF'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleUploadPdf}
                  className="hidden"
                />
              </label>

              {pdfExists && pdfUrl && (
                <>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#4A4945] hover:text-[#1A1A18]"
                  >
                    <ExternalLink size={12} />
                    <span>Open Tab</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleDeletePdf}
                    className="p-2 rounded-lg border border-[#EED5CD] text-[#B54635] hover:bg-[#FDF1EE]"
                    title="Remove PDF"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </div>
          </div>

          {pdfError && (
            <div className="rounded-xl border border-[#EED5CD] bg-[#FDF1EE] px-4 py-2.5 text-xs text-[#9B3222]">
              {pdfError}
            </div>
          )}

          {/* Draft Version Notes */}
          {pdfExists && thesisText.pdfMeta && (
            <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4 space-y-1.5">
              <label className="block text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#8A8882]">
                Current Draft Notes / Version Log
              </label>
              <input
                type="text"
                value={thesisText.pdfMeta.notes ?? ''}
                onChange={(e) =>
                  onChange({
                    ...thesisText,
                    pdfMeta: {
                      ...thesisText.pdfMeta!,
                      notes: e.target.value,
                    },
                  })
                }
                placeholder="e.g., Draft v2 — sent to Dr. Rostova, needs Figure 4 update"
                className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
              />
            </div>
          )}

          {/* Embedded PDF Viewer */}
          {pdfExists && pdfUrl ? (
            <div className="rounded-2xl border border-[#E7E5DF] bg-white overflow-hidden shadow-sm">
              <iframe
                key={pdfUrl}
                src={pdfUrl}
                title="Current Thesis Draft PDF"
                className="w-full h-[74vh] min-h-[540px] border-0"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#DFDDD6] bg-white/60 py-16 px-6 text-center space-y-3">
              <FileText size={28} className="mx-auto text-[#BDBBB4]" strokeWidth={1.5} />
              <div className="text-sm font-medium text-[#1A1A18]">
                Store & Preview Your Current Thesis Draft PDF
              </div>
              <p className="text-xs text-[#7A7872] max-w-md mx-auto leading-relaxed">
                Upload your compiled LaTeX or Word PDF here. It saves directly to disk when running
                locally, or privately in your browser&apos;s IndexedDB when hosted online.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
