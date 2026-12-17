import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Plus, Tag, Trash2, User } from 'lucide-react';
import { Folder, PaperReviewItem, PaperStatus, ThesisItem, WorkspaceData } from '../../types';
import { FOLDER_COLORS } from '../../constants';
import { parseTagsInput } from '../../utils';
import { MarkdownEditor } from '../MarkdownEditor';
import { BacklinksPanel } from '../BacklinksPanel';

interface PaperReviewViewProps {
  folder: Folder;
  items: PaperReviewItem[];
  workspace: WorkspaceData;
  initialItemId?: string | null;
  onAdd: (status?: PaperStatus) => PaperReviewItem;
  onUpdate: (item: PaperReviewItem) => void;
  onDelete: (id: string) => void;
  onNavigateToItem: (item: ThesisItem) => void;
  onOpenWikiLink: (targetTitle: string) => void;
  onOpenInGraph: (nodeId: string) => void;
}

function getPaperStatus(item: PaperReviewItem): PaperStatus {
  // All existing papers without an explicit status belong to 'completed'
  return item.status ?? 'completed';
}

export const PaperReviewView: React.FC<PaperReviewViewProps> = ({
  folder,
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
  const [statusFilter, setStatusFilter] = useState<'all' | PaperStatus>('all');
  const [tagsDraft, setTagsDraft] = useState('');
  const colorMeta = FOLDER_COLORS[folder.color];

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

  useEffect(() => {
    setTagsDraft(activeItem ? activeItem.tags.join(', ') : '');
  }, [activeItem?.id]);

  const toCompleteItems = items.filter((i) => getPaperStatus(i) === 'to-complete');
  const completedItems = items.filter((i) => getPaperStatus(i) === 'completed');

  const handleCreate = (status: PaperStatus) => {
    const created = onAdd(status);
    setSelectedId(created.id);
    setTagsDraft('');
    if (statusFilter !== 'all' && statusFilter !== status) {
      setStatusFilter(status);
    }
  };

  const toggleStatus = (item: PaperReviewItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next: PaperStatus = getPaperStatus(item) === 'completed' ? 'to-complete' : 'completed';
    onUpdate({
      ...item,
      status: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const renderPaperCard = (item: PaperReviewItem) => {
    const isSelected = item.id === activeItem?.id;
    const isCompleted = getPaperStatus(item) === 'completed';

    return (
      <div
        key={item.id}
        onClick={() => setSelectedId(item.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setSelectedId(item.id);
        }}
        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
          isSelected
            ? 'bg-white border-[#1A1A18]/25 shadow-sm'
            : 'bg-white/60 border-[#ECEAE4] hover:bg-white hover:border-[#D9D6CE]'
        }`}
      >
        <div className="flex items-start gap-2">
          <button
            type="button"
            onClick={(e) => toggleStatus(item, e)}
            title={isCompleted ? 'Mark as To Complete' : 'Mark as Completed'}
            className={`mt-0.5 shrink-0 transition-colors ${
              isCompleted
                ? 'text-[#4E8561] hover:text-[#3A684A]'
                : 'text-[#B8B5AD] hover:text-[#1A1A18]'
            }`}
          >
            {isCompleted ? <CheckCircle2 size={14} /> : <Circle size={14} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-[#1A1A18] line-clamp-2 leading-snug">
              {item.title || 'Untitled Paper'}
            </div>
            <div className="text-[11px] text-[#7A7872] mt-1 truncate">
              {item.author || 'No author specified'}
            </div>
            {item.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {item.tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="text-[10px] px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: colorMeta.softBg,
                      color: colorMeta.text,
                    }}
                  >
                    {tag}
                  </span>
                ))}
                {item.tags.length > 3 && (
                  <span className="text-[10px] text-[#8A8882]">+{item.tags.length - 3}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-[calc(100vh-190px)]">
      {/* Left list with Completed & To Complete sections */}
      <div className="w-full lg:w-[305px] shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#7A7872]">
            {completedItems.length} done · {toCompleteItems.length} to read
          </span>
          <button
            type="button"
            onClick={() =>
              handleCreate(statusFilter === 'completed' ? 'completed' : 'to-complete')
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>Add Paper</span>
          </button>
        </div>

        {/* Status Filter Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EFECE6] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`py-1.5 rounded-lg transition-colors ${
              statusFilter === 'all'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('to-complete')}
            className={`py-1.5 rounded-lg transition-colors ${
              statusFilter === 'to-complete'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            To Do ({toCompleteItems.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('completed')}
            className={`py-1.5 rounded-lg transition-colors ${
              statusFilter === 'completed'
                ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                : 'text-[#6E6D68] hover:text-[#1A1A18]'
            }`}
          >
            Done ({completedItems.length})
          </button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFDDD6] bg-white/60 p-6 text-center">
            <BookOpen size={20} className="mx-auto text-[#A3A19A] mb-2" strokeWidth={1.5} />
            <p className="text-xs text-[#6E6D68] mb-3">No paper reviews in this folder yet.</p>
            <button
              type="button"
              onClick={() => handleCreate('to-complete')}
              className="text-xs font-medium text-[#1A1A18] underline underline-offset-2"
            >
              Add your first paper review
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* To Complete Section */}
            {(statusFilter === 'all' || statusFilter === 'to-complete') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#B47B2B]">
                    To Complete ({toCompleteItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCreate('to-complete')}
                    className="text-[10.5px] text-[#7A7872] hover:text-[#1A1A18]"
                  >
                    + Queue
                  </button>
                </div>
                {toCompleteItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#E7E5DF] px-3 py-3 text-center text-[11px] text-[#9A9890]">
                    No papers queued to read
                  </div>
                ) : (
                  <div className="space-y-1.5">{toCompleteItems.map(renderPaperCard)}</div>
                )}
              </div>
            )}

            {/* Completed Section */}
            {(statusFilter === 'all' || statusFilter === 'completed') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#4E8561]">
                    Completed ({completedItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCreate('completed')}
                    className="text-[10.5px] text-[#7A7872] hover:text-[#1A1A18]"
                  >
                    + Add
                  </button>
                </div>
                {completedItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#E7E5DF] px-3 py-3 text-center text-[11px] text-[#9A9890]">
                    No completed papers yet
                  </div>
                ) : (
                  <div className="space-y-1.5">{completedItems.map(renderPaperCard)}</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right detail editor */}
      <div className="flex-1 min-w-0">
        {activeItem ? (
          <div className="rounded-2xl border border-[#E7E5DF] bg-white p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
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
                  placeholder="Paper Title"
                  className="w-full font-serif text-2xl font-medium text-[#1A1A18] placeholder:text-[#BDBBB4] focus:outline-none bg-transparent"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Status toggle pill */}
                <button
                  type="button"
                  onClick={() => toggleStatus(activeItem)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    getPaperStatus(activeItem) === 'completed'
                      ? 'bg-[#EFF5F1] border-[#D5E5DB] text-[#3D5E4A] hover:bg-[#E3EFE7]'
                      : 'bg-[#FBF5EA] border-[#EDE0C5] text-[#8D5E1E] hover:bg-[#F5E9D3]'
                  }`}
                >
                  {getPaperStatus(activeItem) === 'completed' ? (
                    <>
                      <CheckCircle2 size={13} />
                      <span>Completed</span>
                    </>
                  ) : (
                    <>
                      <Circle size={13} />
                      <span>To Complete</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(activeItem.id)}
                  title="Delete paper review"
                  className="p-2 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE] transition-colors shrink-0"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {/* Metadata grid: Author & Tags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-[#F0EEE8]">
              <div className="pt-3">
                <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                  <User size={11} />
                  <span>Author</span>
                </label>
                <input
                  type="text"
                  value={activeItem.author}
                  onChange={(e) =>
                    onUpdate({
                      ...activeItem,
                      author: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="e.g., Vaswani et al. (2017)"
                  className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
                />
              </div>

              <div className="pt-3">
                <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-[#8A8882] mb-1.5">
                  <Tag size={11} />
                  <span>Tags (comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => {
                    setTagsDraft(e.target.value);
                    onUpdate({
                      ...activeItem,
                      tags: parseTagsInput(e.target.value),
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  placeholder="e.g., methodology, baseline, chapter-2"
                  className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A8A69F] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
                />
              </div>
            </div>

            {activeItem.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {activeItem.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center text-xs px-2.5 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: colorMeta.softBg,
                      borderColor: colorMeta.border,
                      color: colorMeta.text,
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Markdown Summary */}
            <MarkdownEditor
              label="Summary (Markdown)"
              value={activeItem.summary}
              onChange={(summary) =>
                onUpdate({
                  ...activeItem,
                  summary,
                  updatedAt: new Date().toISOString(),
                })
              }
              placeholder="Write your paper summary, key takeaways, equations, and critique in Markdown... Use [[Note Title]] to link notes."
              minHeight="380px"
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
            Select or create a paper review to begin writing.
          </div>
        )}
      </div>
    </div>
  );
};
