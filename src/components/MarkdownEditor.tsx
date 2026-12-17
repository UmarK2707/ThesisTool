import React, { useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Columns2, Eye, Link2, PencilLine } from 'lucide-react';
import { ThesisItem } from '../types';
import { getItemDisplayTitle } from '../graphUtils';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  minHeight?: string;
  linkableItems?: ThesisItem[];
  onOpenWikiLink?: (targetTitle: string) => void;
}

type EditorMode = 'write' | 'split' | 'preview';

/**
 * Converts Obsidian-style [[Target]] or [[Target|Alias]] into special markdown links
 * [Alias](wikilink:Target) so react-markdown renders them as interactive links.
 */
function preprocessWikiLinks(md: string): string {
  return md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, rawTarget, rawAlias) => {
    const target = String(rawTarget).trim();
    const alias = rawAlias ? String(rawAlias).trim() : target;
    return `[${alias}](wikilink:${encodeURIComponent(target)})`;
  });
}

export const MarkdownEditor: React.FC<MarkdownEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write in Markdown... Use [[Note Title]] to link notes or #tag for topics.',
  label = 'Markdown',
  minHeight = '340px',
  linkableItems = [],
  onOpenWikiLink,
}) => {
  const [mode, setMode] = useState<EditorMode>('split');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const processedMarkdown = useMemo(() => preprocessWikiLinks(value), [value]);

  const filteredLinkables = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return linkableItems
      .filter((it) => {
        const title = getItemDisplayTitle(it).toLowerCase();
        return !q || title.includes(q);
      })
      .slice(0, 12);
  }, [linkableItems, pickerQuery]);

  const insertWikiLink = (title: string) => {
    const snippet = `[[${title}]]`;
    const el = textareaRef.current;
    if (el && (mode === 'write' || mode === 'split')) {
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      const next = value.slice(0, start) + snippet + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
    } else {
      onChange(value ? `${value}\n\n${snippet}` : snippet);
    }
    setPickerOpen(false);
    setPickerQuery('');
  };

  return (
    <div className="rounded-xl border border-[#E7E5DF] bg-white overflow-visible">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[#ECEAE4] bg-[#FAF9F6] rounded-t-xl flex-wrap">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8A8882]">
            {label}
          </span>
          {linkableItems.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#E2E0D9] bg-white text-[11px] font-medium text-[#5C5B56] hover:text-[#1A1A18] hover:border-[#CFCBC2] transition-colors"
                title="Insert Obsidian-style [[Wiki-Link]] to another note"
              >
                <Link2 size={11} />
                <span>[[ Link Note</span>
              </button>

              {pickerOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-30 w-72 rounded-xl border border-[#E2E0D9] bg-white shadow-lg p-2 space-y-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search note to link..."
                    className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-2.5 py-1.5 text-xs text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                  />
                  <div className="max-h-52 overflow-y-auto divide-y divide-[#F4F2EC]">
                    {filteredLinkables.length === 0 ? (
                      <div className="px-2 py-3 text-center text-[11px] text-[#8A8882]">
                        No matching notes
                      </div>
                    ) : (
                      filteredLinkables.map((it) => {
                        const title = getItemDisplayTitle(it);
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => insertWikiLink(title)}
                            className="w-full text-left px-2.5 py-1.5 hover:bg-[#FAF9F6] rounded-md transition-colors"
                          >
                            <div className="text-xs font-medium text-[#1A1A18] truncate">
                              {title}
                            </div>
                            <div className="text-[10px] text-[#8A8882] capitalize">
                              {it.type.replace('-', ' ')}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#EFECE6] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
              mode === 'write'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            <PencilLine size={11} />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
              mode === 'split'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            <Columns2 size={11} />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors ${
              mode === 'preview'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            <Eye size={11} />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`grid overflow-hidden rounded-b-xl ${mode === 'split' ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#ECEAE4]' : 'grid-cols-1'}`}
        style={{ minHeight }}
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full h-full min-h-[300px] resize-y p-4 font-mono text-[13px] leading-relaxed text-[#262623] bg-white placeholder:text-[#A8A69F] focus:outline-none"
          />
        )}
        {(mode === 'preview' || mode === 'split') && (
          <div className="p-5 bg-[#FCFBF9] overflow-y-auto">
            {value.trim() ? (
              <div className="md-prose">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ href, children, ...props }) => {
                      if (href && href.startsWith('wikilink:')) {
                        const target = decodeURIComponent(href.slice('wikilink:'.length));
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenWikiLink?.(target)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-[#EEF3F7] text-[#39526A] border border-[#D3DFE9] hover:bg-[#E1EBF3] text-[0.86em] font-medium no-underline transition-colors align-baseline"
                            title={`Jump to "${target}"`}
                          >
                            <Link2 size={11} className="shrink-0" />
                            <span>{children}</span>
                          </button>
                        );
                      }
                      return (
                        <a href={href} target="_blank" rel="noreferrer" {...props}>
                          {children}
                        </a>
                      );
                    },
                  }}
                >
                  {processedMarkdown}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="text-sm text-[#A3A19A] italic">
                Nothing to preview yet. Start writing in Markdown or link notes with [[Note Title]]...
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
