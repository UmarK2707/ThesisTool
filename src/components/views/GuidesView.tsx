import React, { useEffect, useState } from 'react';
import { Compass, Plus, Trash2 } from 'lucide-react';
import { Folder, GuideItem, ThesisItem, WorkspaceData } from '../../types';
import { formatShortDate } from '../../utils';
import { MarkdownEditor } from '../MarkdownEditor';
import { BacklinksPanel } from '../BacklinksPanel';

interface GuidesViewProps {
  folder: Folder;
  items: GuideItem[];
  workspace: WorkspaceData;
  initialItemId?: string | null;
  onAdd: () => GuideItem;
  onUpdate: (item: GuideItem) => void;
  onDelete: (id: string) => void;
  onNavigateToItem: (item: ThesisItem) => void;
  onOpenWikiLink: (targetTitle: string) => void;
  onOpenInGraph: (nodeId: string) => void;
}

export const GuidesView: React.FC<GuidesViewProps> = ({
  items,
  workspace,
  initialItemId,
  onAdd,
  onUpdate,
  onDelete,
  onNavigateToItem,
  onOpenWikiLink,
  onOpenInGraph,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialItemId && items.some((i) => i.id === initialItemId)
      ? initialItemId
      : (items[0]?.id ?? null)
  );

  useEffect(() => {
    if (initialItemId && items.some((i) => i.id === initialItemId)) {
      setSelectedId(initialItemId);
    }
  }, [initialItemId, items]);

  useEffect(() => {
    if (!items.some((i) => i.id === selectedId)) {
      setSelectedId(items[0]?.id ?? null);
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
      <div className="w-full lg:w-[270px] shrink-0 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#7A7872]">
            {items.length} {items.length === 1 ? 'guide' : 'guides'}
          </span>
          <button
            type="button"
            onClick={handleCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>New Guide</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFDDD6] bg-white/60 p-6 text-center">
            <Compass size={20} className="mx-auto text-[#A3A19A] mb-2" strokeWidth={1.5} />
            <p className="text-xs text-[#6E6D68] mb-3">No guides in this folder yet.</p>
            <button
              type="button"
              onClick={handleCreate}
              className="text-xs font-medium text-[#1A1A18] underline underline-offset-2"
            >
              Create your first guide
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.map((item) => {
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
                  <div className="text-[13px] font-medium text-[#1A1A18] line-clamp-2 leading-snug">
                    {item.title || 'Untitled Guide'}
                  </div>
                  <div className="text-[11px] text-[#8A8882] mt-1">
                    Updated {formatShortDate(item.updatedAt)}
                  </div>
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
                placeholder="Guide Title"
                className="flex-1 min-w-0 font-serif text-2xl font-medium text-[#1A1A18] placeholder:text-[#BDBBB4] focus:outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => onDelete(activeItem.id)}
                title="Delete guide"
                className="p-2 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE] transition-colors shrink-0"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <MarkdownEditor
              label="Content (Markdown)"
              value={activeItem.content}
              onChange={(content) =>
                onUpdate({
                  ...activeItem,
                  content,
                  updatedAt: new Date().toISOString(),
                })
              }
              placeholder="Write your guide, checklist, commands, or reference notes in Markdown... Use [[Note Title]] to link notes."
              minHeight="440px"
              linkableItems={workspace.items.filter((it) => it.id !== activeItem.id)}
              onOpenWikiLink={onOpenWikiLink}
            />

            <BacklinksPanel
              workspace={workspace}
              item={activeItem}
              onNavigateToItem={onNavigateToItem}
              onOpenInGraph={onOpenInGraph}
            />
          </div>
        ) : (
          <div className="h-full min-h-[320px] rounded-2xl border border-dashed border-[#DFDDD6] bg-white/40 flex items-center justify-center text-sm text-[#8A8882]">
            Select or create a guide to start writing.
          </div>
        )}
      </div>
    </div>
  );
};
