import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, MessageSquareText, Plus, Trash2, Users } from 'lucide-react';
import { Folder, MeetingLogItem, ThesisItem, WorkspaceData } from '../../types';
import { formatShortDate } from '../../utils';
import { BacklinksPanel } from '../BacklinksPanel';

interface MeetingLogViewProps {
  folder: Folder;
  items: MeetingLogItem[];
  workspace: WorkspaceData;
  initialItemId?: string | null;
  onAdd: () => MeetingLogItem;
  onUpdate: (item: MeetingLogItem) => void;
  onDelete: (id: string) => void;
  onNavigateToItem: (item: ThesisItem) => void;
  onOpenInGraph: (nodeId: string) => void;
}

export const MeetingLogView: React.FC<MeetingLogViewProps> = ({
  items,
  workspace,
  initialItemId,
  onAdd,
  onUpdate,
  onDelete,
  onNavigateToItem,
  onOpenInGraph,
}) => {
  const sortedItems = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const [selectedId, setSelectedId] = useState<string | null>(
    initialItemId && items.some((i) => i.id === initialItemId)
      ? initialItemId
      : (sortedItems[0]?.id ?? null)
  );

  useEffect(() => {
    if (initialItemId && items.some((i) => i.id === initialItemId)) {
      setSelectedId(initialItemId);
    }
  }, [initialItemId, items]);

  useEffect(() => {
    if (!items.some((i) => i.id === selectedId)) {
      setSelectedId(sortedItems[0]?.id ?? null);
    }
  }, [items, selectedId]);

  const activeItem = items.find((i) => i.id === selectedId) ?? null;

  const handleCreate = () => {
    const created = onAdd();
    setSelectedId(created.id);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-190px)]">
      {/* Left list */}
      <div className="w-full lg:w-[290px] shrink-0 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#7A7872]">
            {items.length} {items.length === 1 ? 'meeting' : 'meetings'}
          </span>
          <button
            type="button"
            onClick={handleCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>Log Meeting</span>
          </button>
        </div>

        {sortedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFDDD6] bg-white/60 p-6 text-center">
            <MessageSquareText
              size={20}
              className="mx-auto text-[#A3A19A] mb-2"
              strokeWidth={1.5}
            />
            <p className="text-xs text-[#6E6D68] mb-3">No meeting logs recorded yet.</p>
            <button
              type="button"
              onClick={handleCreate}
              className="text-xs font-medium text-[#1A1A18] underline underline-offset-2"
            >
              Create your first meeting log
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {sortedItems.map((item) => {
              const isSelected = item.id === activeItem?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-white border-[#1A1A18]/25 shadow-sm'
                      : 'bg-white/60 border-[#ECEAE4] hover:bg-white hover:border-[#D9D6CE]'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[#7A7872] mb-1">
                    {formatShortDate(item.date)}
                  </div>
                  <div className="text-[13px] font-medium text-[#1A1A18] line-clamp-2 leading-snug">
                    {item.title || 'Untitled Meeting'}
                  </div>
                  {item.attendees && (
                    <div className="text-[11px] text-[#8A8882] mt-1.5 truncate">
                      {item.attendees}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right detail editor */}
      <div className="flex-1 min-w-0">
        {activeItem ? (
          <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-start justify-between gap-4">
              <input
                type="text"
                value={activeItem.title}
                onChange={(e) =>
                  onUpdate({
                    ...activeItem,
                    title: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                placeholder="Meeting Title"
                className="flex-1 min-w-0 font-serif text-2xl font-medium text-[#1A1A18] placeholder:text-[#BDBBB4] focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => onDelete(activeItem.id)}
                title="Delete meeting log"
                className="p-2 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE] transition-colors shrink-0"
              >
                <Trash2 size={15} />
              </button>
            </div>

            {/* Date & Attendees */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#F0EEE8]">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                  <Calendar size={11} />
                  <span>Date</span>
                </label>
                <input
                  type="date"
                  value={activeItem.date}
                  onChange={(e) =>
                    onUpdate({
                      ...activeItem,
                      date: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                  <Users size={11} />
                  <span>Attendees</span>
                </label>
                <input
                  type="text"
                  value={activeItem.attendees}
                  onChange={(e) =>
                    onUpdate({
                      ...activeItem,
                      attendees: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="e.g., Dr. Rostova, Prof. Vance, Me"
                  className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
                />
              </div>
            </div>

            {/* Summary */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                Summary
              </label>
              <textarea
                value={activeItem.summary}
                onChange={(e) =>
                  onUpdate({
                    ...activeItem,
                    summary: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                rows={7}
                placeholder="Key discussion points, decisions, and advisor feedback..."
                className="w-full rounded-xl border border-[#E7E5DF] bg-[#FAF9F6] p-4 text-sm leading-relaxed text-[#262623] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors resize-y"
              />
            </div>

            {/* To Do */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                <CheckCircle2 size={11} />
                <span>To Do</span>
              </label>
              <textarea
                value={activeItem.todo}
                onChange={(e) =>
                  onUpdate({
                    ...activeItem,
                    todo: e.target.value,
                    updatedAt: new Date().toISOString(),
                  })
                }
                rows={5}
                placeholder="Action items and next steps before the next meeting..."
                className="w-full rounded-xl border border-[#E7E5DF] bg-[#FAF9F6] p-4 text-sm leading-relaxed text-[#262623] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors resize-y"
              />
            </div>

            <BacklinksPanel
              workspace={workspace}
              item={activeItem}
              onNavigateToItem={onNavigateToItem}
              onOpenInGraph={onOpenInGraph}
            />
          </div>
        ) : (
          <div className="h-full min-h-[320px] rounded-2xl border border-dashed border-[#DFDDD6] bg-white/40 flex items-center justify-center text-sm text-[#8A8882]">
            Select or create a meeting log to record notes.
          </div>
        )}
      </div>
    </div>
  );
};
