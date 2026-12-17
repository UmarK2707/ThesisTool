import React, { useState } from 'react';
import {
  BarChart3,
  BookMarked,
  ChevronDown,
  ChevronRight,
  Clock,
  Command,
  Download,
  FolderPlus,
  Home,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Folder, ThesisItem } from '../types';
import { FOLDER_COLORS } from '../constants';
import { FolderIcon } from './FolderIcon';

interface SidebarProps {
  thesisTitle: string;
  onChangeThesisTitle: (title: string) => void;
  folders: Folder[];
  items: ThesisItem[];
  activeView:
    | 'overview'
    | 'graph'
    | 'visualizations'
    | 'time-tracker'
    | 'thesis-text'
    | 'folder';
  selectedFolderId: string | null;
  searchQuery: string;
  saveStatus: 'loading' | 'saving' | 'saved-disk' | 'saved-browser';
  onSearchChange: (q: string) => void;
  onOpenCommandPalette: () => void;
  onSelectHome: () => void;
  onSelectThesisText: () => void;
  onSelectTimeTracker: () => void;
  onSelectGraph: () => void;
  onSelectVisualizations: () => void;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (parentId: string | null) => void;
  onEditFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onExportData: () => void;
  onImportData: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  thesisTitle,
  onChangeThesisTitle,
  folders,
  items,
  activeView,
  selectedFolderId,
  searchQuery,
  saveStatus,
  onSearchChange,
  onOpenCommandPalette,
  onSelectHome,
  onSelectThesisText,
  onSelectTimeTracker,
  onSelectGraph,
  onSelectVisualizations,
  onSelectFolder,
  onCreateFolder,
  onEditFolder,
  onDeleteFolder,
  onExportData,
  onImportData,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    folders.forEach((f) => {
      initial[f.id] = true;
    });
    return initial;
  });
  const [editingTitle, setEditingTitle] = useState(false);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getItemCount = (folderId: string): number =>
    items.filter((item) => item.folderId === folderId).length;

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = folders.filter((f) => f.parentId === parentId);
    if (children.length === 0) return null;

    return children.map((folder) => {
      const subFolders = folders.filter((f) => f.parentId === folder.id);
      const hasChildren = subFolders.length > 0;
      const isExpanded = expandedIds[folder.id] ?? true;
      const isSelected = activeView === 'folder' && selectedFolderId === folder.id;
      const count = getItemCount(folder.id);
      const colorMeta = FOLDER_COLORS[folder.color] || FOLDER_COLORS.stone;

      return (
        <div key={folder.id}>
          <div
            onClick={() => onSelectFolder(folder.id)}
            style={{ paddingLeft: `${10 + depth * 16}px` }}
            className={`group flex items-center gap-1.5 pr-2 py-1.5 rounded-lg cursor-pointer transition-colors text-[13px] ${
              isSelected
                ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
                : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
            }`}
          >
            {/* Expand chevron */}
            <button
              type="button"
              onClick={(e) => (hasChildren ? toggleExpand(folder.id, e) : undefined)}
              className={`w-4 h-4 flex items-center justify-center rounded text-[#9A9890] hover:text-[#1A1A18] shrink-0 ${
                hasChildren ? 'visible' : 'invisible'
              }`}
              aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
            >
              {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>

            {/* Color dot + Minimalist type icon */}
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: colorMeta.hex }}
            />
            <FolderIcon type={folder.type} color={folder.color} size={14} />

            {/* Folder Name */}
            <span className="truncate flex-1 ml-0.5">{folder.name}</span>

            {/* Count badge (hidden on hover when actions appear) */}
            <span className="text-[11px] text-[#9B9992] tabular-nums group-hover:hidden">
              {count > 0 ? count : ''}
            </span>

            {/* Hover quick actions */}
            <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                title="Add subfolder"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedIds((prev) => ({ ...prev, [folder.id]: true }));
                  onCreateFolder(folder.id);
                }}
                className="p-1 rounded hover:bg-white/80 text-[#7A7872] hover:text-[#1A1A18]"
              >
                <FolderPlus size={12} />
              </button>
              <button
                type="button"
                title="Edit folder"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditFolder(folder);
                }}
                className="p-1 rounded hover:bg-white/80 text-[#7A7872] hover:text-[#1A1A18]"
              >
                <Pencil size={12} />
              </button>
              <button
                type="button"
                title="Delete folder"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFolder(folder);
                }}
                className="p-1 rounded hover:bg-white/80 text-[#7A7872] hover:text-[#B54635]"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          {hasChildren && isExpanded && (
            <div className="mt-0.5">{renderFolderTree(folder.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <aside className="w-[272px] shrink-0 h-full bg-[#F5F4F0] border-r border-[#E7E5DF] flex flex-col select-none">
      {/* Brand / Thesis Title */}
      <div className="px-4 pt-5 pb-3">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-md bg-[#1A1A18] text-[#FAF9F6] flex items-center justify-center font-serif text-sm font-medium">
            F
          </div>
          {editingTitle ? (
            <input
              type="text"
              autoFocus
              value={thesisTitle}
              onChange={(e) => onChangeThesisTitle(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setEditingTitle(false);
              }}
              className="flex-1 min-w-0 bg-white border border-[#D4D2CA] rounded px-1.5 py-0.5 text-[14px] font-medium text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Click to rename workspace"
              className="text-left truncate flex-1 text-[14px] font-semibold tracking-[-0.01em] text-[#1A1A18] hover:opacity-75 transition-opacity"
            >
              {thesisTitle}
            </button>
          )}
        </div>
        <p className="text-[11px] text-[#8A8882] pl-8">Personal Thesis Tool</p>
      </div>

      {/* Search + Quick Switcher */}
      <div className="px-3 pb-3 space-y-1.5">
        <div className="relative">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9A9890]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search notes, papers, tasks..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/80 border border-[#E5E3DC] text-xs text-[#1A1A18] placeholder:text-[#A09E97] focus:outline-none focus:bg-white focus:border-[#C8C5BC] transition-colors"
          />
        </div>
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-[11px] text-[#7A7872] hover:bg-[#ECEAE4]/70 hover:text-[#1A1A18] transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <Command size={11} />
            <span>Quick Switcher</span>
          </span>
          <kbd className="text-[10px] px-1.5 py-0.2 rounded bg-white/80 border border-[#E2E0D9] text-[#8A8882]">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Primary Workspace Views */}
      <div className="px-3 pb-2 space-y-0.5">
        <button
          type="button"
          onClick={onSelectHome}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
            activeView === 'overview'
              ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
              : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
          }`}
        >
          <Home size={14} strokeWidth={1.75} className="text-[#6E6D68]" />
          <span>Overview</span>
        </button>
        <button
          type="button"
          onClick={onSelectThesisText}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
            activeView === 'thesis-text'
              ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
              : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
          }`}
        >
          <BookMarked size={14} strokeWidth={1.75} className="text-[#B55B42]" />
          <span>Thesis Text</span>
        </button>
        <button
          type="button"
          onClick={onSelectTimeTracker}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
            activeView === 'time-tracker'
              ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
              : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
          }`}
        >
          <Clock size={14} strokeWidth={1.75} className="text-[#B47B2B]" />
          <span>Time Tracker</span>
        </button>
        <button
          type="button"
          onClick={onSelectGraph}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
            activeView === 'graph'
              ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
              : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
          }`}
        >
          <Network size={14} strokeWidth={1.75} className="text-[#557A63]" />
          <span>Knowledge Graph</span>
        </button>
        <button
          type="button"
          onClick={onSelectVisualizations}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors ${
            activeView === 'visualizations'
              ? 'bg-[#ECEAE4]/80 text-[#1A1A18] font-medium'
              : 'text-[#4A4945] hover:bg-[#F1EFE9] hover:text-[#1A1A18]'
          }`}
        >
          <BarChart3 size={14} strokeWidth={1.75} className="text-[#4C6882]" />
          <span>Visualizations</span>
        </button>
      </div>

      {/* Folders Header */}
      <div className="px-4 pt-2 pb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8E8C85]">
          Folders
        </span>
        <button
          type="button"
          onClick={() => onCreateFolder(null)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6E6D68] hover:text-[#1A1A18] px-1.5 py-0.5 rounded hover:bg-[#EAE8E1] transition-colors"
          title="Add top-level folder"
        >
          <Plus size={12} />
          <span>New</span>
        </button>
      </div>

      {/* Nested Folder Tree */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-0.5">
        {folders.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <p className="text-xs text-[#8A8882] mb-2">No folders yet</p>
            <button
              type="button"
              onClick={() => onCreateFolder(null)}
              className="text-xs font-medium text-[#1A1A18] underline underline-offset-2"
            >
              Create your first folder
            </button>
          </div>
        ) : (
          renderFolderTree(null, 0)
        )}
      </div>

      {/* Footer Backup & Persistence Status */}
      <div className="px-3 py-2.5 border-t border-[#E7E5DF] space-y-2 text-[11px] text-[#7A7872]">
        <div
          className="flex items-center gap-1.5 px-2 text-[10.5px]"
          title="All changes are automatically saved to data/workspace.json on your computer"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              saveStatus === 'saved-disk'
                ? 'bg-[#4E8561]'
                : saveStatus === 'saving' || saveStatus === 'loading'
                  ? 'bg-[#B47B2B]'
                  : 'bg-[#9A9890]'
            }`}
          />
          <span className="truncate">
            {saveStatus === 'saved-disk'
              ? 'Saved to disk (data/workspace.json)'
              : saveStatus === 'saving'
                ? 'Saving to disk...'
                : saveStatus === 'loading'
                  ? 'Syncing workspace...'
                  : 'Saved in browser'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExportData}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-[#EAE8E1] hover:text-[#1A1A18] transition-colors"
            title="Export workspace as JSON"
          >
            <Download size={12} />
            <span>Export</span>
          </button>
          <label
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-[#EAE8E1] hover:text-[#1A1A18] transition-colors cursor-pointer"
            title="Import workspace JSON"
          >
            <Upload size={12} />
            <span>Import</span>
            <input
              type="file"
              accept="application/json"
              onChange={onImportData}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </aside>
  );
};
