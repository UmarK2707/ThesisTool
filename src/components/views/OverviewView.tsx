import React from 'react';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import {
  DeadlineItem,
  Folder,
  PaperReviewItem,
  ThesisItem,
  TodoItem,
} from '../../types';
import { FOLDER_COLORS, FOLDER_TYPES, PRIORITY_META } from '../../constants';
import { formatShortDate, getDaysUntil } from '../../utils';
import { FolderIcon } from '../FolderIcon';

interface OverviewViewProps {
  thesisTitle: string;
  folders: Folder[];
  items: ThesisItem[];
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  thesisTitle,
  folders,
  items,
  onSelectFolder,
  onCreateFolder,
}) => {
  const papers = items.filter((i): i is PaperReviewItem => i.type === 'paper-review');
  const deadlines = items
    .filter((i): i is DeadlineItem => i.type === 'deadlines' && !i.completed)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const openTodos = items
    .filter((i): i is TodoItem => i.type === 'todos' && !i.completed)
    .sort((a, b) => PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank);

  const folderMap = new Map(folders.map((f) => [f.id, f]));

  const stats = [
    { label: 'Folders', value: folders.length },
    { label: 'Paper Reviews', value: papers.length },
    { label: 'Open Deadlines', value: deadlines.length },
    { label: 'Pending TODOs', value: openTodos.length },
  ];

  return (
    <div className="max-w-5xl space-y-8">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-[0.08em] text-[#8A8882] mb-1.5">
            Workspace Overview
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.015em] text-[#1A1A18]">
            {thesisTitle}
          </h1>
        </div>
        <button
          type="button"
          onClick={onCreateFolder}
          className="px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
        >
          + New Folder
        </button>
      </div>

      {/* Minimalist stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-[#E7E5DF] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
          >
            <div className="text-2xl font-serif font-medium text-[#1A1A18] tabular-nums">
              {s.value}
            </div>
            <div className="text-xs text-[#7A7872] mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Folders quick grid */}
      <section>
        <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-[#8A8882] mb-3">
          Your Folders
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {folders.map((folder) => {
            const count = items.filter((i) => i.folderId === folder.id).length;
            const colorMeta = FOLDER_COLORS[folder.color];
            const parent = folder.parentId ? folderMap.get(folder.parentId) : null;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className="group text-left rounded-xl border border-[#E7E5DF] bg-white p-4 hover:border-[#CFCBC2] hover:shadow-sm transition-all flex items-start gap-3"
              >
                <FolderIcon type={folder.type} color={folder.color} size={16} withBadge />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#1A1A18] truncate">
                      {folder.name}
                    </span>
                    <ArrowRight
                      size={13}
                      className="text-[#BDBBB4] group-hover:text-[#1A1A18] group-hover:translate-x-0.5 transition-all shrink-0"
                    />
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-[#7A7872]">
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                      style={{ backgroundColor: colorMeta.softBg, color: colorMeta.text }}
                    >
                      {FOLDER_TYPES[folder.type].shortLabel}
                    </span>
                    <span>
                      {count} {count === 1 ? 'item' : 'items'}
                    </span>
                    {parent && <span className="truncate text-[#9A9890]">in {parent.name}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Deadlines + Priority TODOs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Deadlines */}
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5">
          <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-[#8A8882] mb-3.5">
            Upcoming Deadlines
          </h2>
          {deadlines.length === 0 ? (
            <p className="text-sm text-[#8A8882] py-4">No upcoming deadlines.</p>
          ) : (
            <div className="space-y-3">
              {deadlines.slice(0, 4).map((d) => {
                const cd = getDaysUntil(d.date);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectFolder(d.folderId)}
                    className="w-full text-left flex items-start justify-between gap-3 p-2.5 -mx-2.5 rounded-lg hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1A1A18] truncate">{d.title}</div>
                      {d.subtitle && (
                        <div className="text-xs text-[#7A7872] truncate mt-0.5">{d.subtitle}</div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1 text-xs text-[#5C5B56]">
                        <Calendar size={11} />
                        <span>{formatShortDate(d.date)}</span>
                      </div>
                      {cd && (
                        <div
                          className={`text-[10px] mt-0.5 font-medium ${
                            cd.isPast
                              ? 'text-[#A63A28]'
                              : cd.isSoon
                                ? 'text-[#94621D]'
                                : 'text-[#8A8882]'
                          }`}
                        >
                          {cd.label}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Top Priority TODOs */}
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5">
          <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-[#8A8882] mb-3.5">
            Priority TODOs
          </h2>
          {openTodos.length === 0 ? (
            <p className="text-sm text-[#8A8882] py-4">All tasks completed.</p>
          ) : (
            <div className="space-y-2.5">
              {openTodos.slice(0, 5).map((t) => {
                const pMeta = PRIORITY_META[t.priority];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectFolder(t.folderId)}
                    className="w-full text-left flex items-center justify-between gap-3 p-2.5 -mx-2.5 rounded-lg hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-[#1A1A18] truncate">{t.name}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {t.estimatedTime && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#7A7872]">
                          <Clock size={10} />
                          {t.estimatedTime}
                        </span>
                      )}
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: pMeta.bg, color: pMeta.text }}
                      >
                        {pMeta.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
