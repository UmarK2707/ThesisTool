import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  Clock,
  Folder as FolderIconLucide,
  Hash,
  Home,
  Network,
  Search,
  User,
} from 'lucide-react';
import { Folder, ThesisItem, WorkspaceData } from '../types';
import { getItemDisplayTitle, getItemTags, parseAuthors, tagNodeId, authorNodeId } from '../graphUtils';
import { FolderIcon } from './FolderIcon';

interface CommandPaletteProps {
  isOpen: boolean;
  workspace: WorkspaceData;
  onClose: () => void;
  onSelectHome: () => void;
  onSelectThesisText: () => void;
  onSelectTimeTracker: () => void;
  onSelectGraph: (focusNodeId?: string) => void;
  onSelectVisualizations: () => void;
  onSelectFolder: (folderId: string) => void;
  onSelectItem: (item: ThesisItem) => void;
}

interface PaletteOption {
  id: string;
  label: string;
  sublabel: string;
  kind: 'nav' | 'folder' | 'item' | 'tag' | 'author';
  folder?: Folder;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  workspace,
  onClose,
  onSelectHome,
  onSelectThesisText,
  onSelectTimeTracker,
  onSelectGraph,
  onSelectVisualizations,
  onSelectFolder,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  const allOptions = useMemo<PaletteOption[]>(() => {
    const folderMap = new Map(workspace.folders.map((f) => [f.id, f]));
    const opts: PaletteOption[] = [
      {
        id: 'nav-home',
        label: 'Overview',
        sublabel: 'Workspace home dashboard',
        kind: 'nav',
        action: onSelectHome,
      },
      {
        id: 'nav-thesis',
        label: 'Thesis Text Studio',
        sublabel: 'Current Draft PDF, Section Blueprint, and Manuscript Writer',
        kind: 'nav',
        action: onSelectThesisText,
      },
      {
        id: 'nav-time',
        label: 'Time Worked & Time To Work',
        sublabel: 'Session timer, hours logged, and remaining thesis time',
        kind: 'nav',
        action: onSelectTimeTracker,
      },
      {
        id: 'nav-graph',
        label: 'Knowledge Graph & Mind Map',
        sublabel: 'Explore linked papers, tags, authors, and topics',
        kind: 'nav',
        action: () => onSelectGraph(),
      },
      {
        id: 'nav-viz',
        label: 'Visualizations & Vault Analytics',
        sublabel: 'Charts, tag co-occurrence, authors, and thesis stats',
        kind: 'nav',
        action: onSelectVisualizations,
      },
    ];

    for (const folder of workspace.folders) {
      opts.push({
        id: `fld-${folder.id}`,
        label: folder.name,
        sublabel: `Folder · ${folder.type.replace('-', ' ')}`,
        kind: 'folder',
        folder,
        action: () => onSelectFolder(folder.id),
      });
    }

    const tagSet = new Set<string>();
    const authorSet = new Set<string>();

    for (const item of workspace.items) {
      const folder = folderMap.get(item.folderId);
      opts.push({
        id: `item-${item.id}`,
        label: getItemDisplayTitle(item),
        sublabel: `${folder ? folder.name : 'Note'} · ${item.type.replace('-', ' ')}`,
        kind: 'item',
        folder,
        action: () => onSelectItem(item),
      });
      for (const t of getItemTags(item)) tagSet.add(t);
      if (item.type === 'paper-review' && item.author) {
        for (const a of parseAuthors(item.author)) authorSet.add(a);
      }
    }

    for (const tag of Array.from(tagSet).sort()) {
      opts.push({
        id: `tag-${tag}`,
        label: `#${tag}`,
        sublabel: 'Inspect tag cluster in Knowledge Graph',
        kind: 'tag',
        action: () => onSelectGraph(tagNodeId(tag)),
      });
    }

    for (const author of Array.from(authorSet).sort()) {
      opts.push({
        id: `author-${author}`,
        label: author,
        sublabel: 'Inspect author network in Knowledge Graph',
        kind: 'author',
        action: () => onSelectGraph(authorNodeId(author)),
      });
    }

    return opts;
  }, [
    workspace,
    onSelectHome,
    onSelectThesisText,
    onSelectTimeTracker,
    onSelectGraph,
    onSelectVisualizations,
    onSelectFolder,
    onSelectItem,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allOptions.slice(0, 14);
    return allOptions
      .filter(
        (o) => o.label.toLowerCase().includes(q) || o.sublabel.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allOptions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].action();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] bg-black/25 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-[#E2E0D9] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#ECEAE4]">
          <Search size={16} className="text-[#8A8882] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to note, folder, #tag, author, Graph, or Visualizations..."
            className="flex-1 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none bg-transparent"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[#F3F2EE] text-[#7A7872] border border-[#E5E3DC]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#8A8882]">
              No matching notes, tags, or authors found.
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    opt.action();
                    onClose();
                  }}
                  className={`w-full text-left flex items-center gap-3 px-4 py-2.5 transition-colors ${
                    isActive ? 'bg-[#F5F4F0]' : 'bg-white'
                  }`}
                >
                  <div className="w-7 h-7 rounded-lg bg-[#FAF9F6] border border-[#ECEAE4] flex items-center justify-center shrink-0 text-[#5C5B56]">
                    {opt.id === 'nav-home' && <Home size={14} />}
                    {opt.id === 'nav-thesis' && <BookMarked size={14} className="text-[#B55B42]" />}
                    {opt.id === 'nav-time' && <Clock size={14} className="text-[#B47B2B]" />}
                    {opt.id === 'nav-graph' && <Network size={14} />}
                    {opt.id === 'nav-viz' && <BarChart3 size={14} />}
                    {opt.kind === 'folder' && opt.folder && (
                      <FolderIcon type={opt.folder.type} color={opt.folder.color} size={14} />
                    )}
                    {opt.kind === 'item' && opt.folder ? (
                      <FolderIcon type={opt.folder.type} color={opt.folder.color} size={14} />
                    ) : opt.kind === 'item' ? (
                      <FolderIconLucide size={14} />
                    ) : null}
                    {opt.kind === 'tag' && <Hash size={14} className="text-[#557A63]" />}
                    {opt.kind === 'author' && <User size={14} className="text-[#775982]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#1A1A18] truncate">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[#8A8882] truncate">{opt.sublabel}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#ECEAE4] bg-[#FAF9F6] flex items-center justify-between text-[10.5px] text-[#8A8882]">
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span>Obsidian-style Quick Switcher</span>
        </div>
      </div>
    </div>
  );
};
