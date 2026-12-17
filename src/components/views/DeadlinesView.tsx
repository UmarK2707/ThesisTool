import React, { useState } from 'react';
import { Calendar, CalendarClock, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { DeadlineItem, Folder } from '../../types';
import { formatShortDate, getDaysUntil, todayISO } from '../../utils';

interface DeadlinesViewProps {
  folder: Folder;
  items: DeadlineItem[];
  onAdd: (data: { title: string; date: string; subtitle: string }) => void;
  onUpdate: (item: DeadlineItem) => void;
  onDelete: (id: string) => void;
}

export const DeadlinesView: React.FC<DeadlinesViewProps> = ({
  items,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [subtitle, setSubtitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ title: string; date: string; subtitle: string }>({
    title: '',
    date: '',
    subtitle: '',
  });

  const sorted = [...items].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31');
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      title: title.trim(),
      date,
      subtitle: subtitle.trim(),
    });
    setTitle('');
    setSubtitle('');
  };

  const startEdit = (item: DeadlineItem) => {
    setEditingId(item.id);
    setEditDraft({
      title: item.title,
      date: item.date,
      subtitle: item.subtitle,
    });
  };

  const saveEdit = (item: DeadlineItem) => {
    if (!editDraft.title.trim()) return;
    onUpdate({
      ...item,
      title: editDraft.title.trim(),
      date: editDraft.date,
      subtitle: editDraft.subtitle.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Add form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
      >
        <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8A8882] mb-3">
          Add Deadline or Milestone
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., Chapter 4 Draft)"
            required
            className="md:col-span-5 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="md:col-span-3 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle / details"
            className="md:col-span-4 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>Add Deadline</span>
          </button>
        </div>
      </form>

      {/* List */}
      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFDDD6] bg-white/50 p-10 text-center">
          <CalendarClock size={22} className="mx-auto text-[#A3A19A] mb-2" strokeWidth={1.5} />
          <p className="text-sm text-[#6E6D68]">No deadlines or milestones yet.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((item) => {
            const countdown = getDaysUntil(item.date);
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#1A1A18]/30 bg-white p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      className="md:col-span-5 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                      placeholder="Title"
                    />
                    <input
                      type="date"
                      value={editDraft.date}
                      onChange={(e) => setEditDraft({ ...editDraft, date: e.target.value })}
                      className="md:col-span-3 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                    />
                    <input
                      type="text"
                      value={editDraft.subtitle}
                      onChange={(e) => setEditDraft({ ...editDraft, subtitle: e.target.value })}
                      className="md:col-span-4 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                      placeholder="Subtitle"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-[#6E6D68] hover:bg-[#F3F2EE]"
                    >
                      <X size={12} /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F]"
                    >
                      <Check size={12} /> Save
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className={`group flex items-start gap-4 rounded-xl border bg-white px-5 py-4 transition-all ${
                  item.completed
                    ? 'border-[#ECEAE4] opacity-60'
                    : 'border-[#E7E5DF] hover:border-[#D4D2CA] shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
                }`}
              >
                {/* Complete toggle */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...item,
                      completed: !item.completed,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    item.completed
                      ? 'bg-[#1A1A18] border-[#1A1A18] text-white'
                      : 'border-[#CFCBC2] hover:border-[#1A1A18]'
                  }`}
                  aria-label="Toggle completed"
                >
                  {item.completed && <Check size={11} strokeWidth={2.5} />}
                </button>

                {/* Main info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3
                      className={`text-[15px] font-medium text-[#1A1A18] ${
                        item.completed ? 'line-through text-[#7A7872]' : ''
                      }`}
                    >
                      {item.title}
                    </h3>
                    {!item.completed && countdown && (
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          countdown.isPast
                            ? 'bg-[#FDF1EE] text-[#A63A28]'
                            : countdown.isSoon
                              ? 'bg-[#FBF5EA] text-[#94621D]'
                              : 'bg-[#F3F2EE] text-[#6E6D68]'
                        }`}
                      >
                        {countdown.label}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="text-sm text-[#6E6D68] mt-1 leading-relaxed">{item.subtitle}</p>
                  )}
                </div>

                {/* Date & actions */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5B56] bg-[#FAF9F6] border border-[#ECEAE4] px-2.5 py-1 rounded-lg">
                    <Calendar size={12} className="text-[#8A8882]" />
                    <span>{formatShortDate(item.date)}</span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="p-1.5 rounded-lg text-[#8A8882] hover:text-[#1A1A18] hover:bg-[#F3F2EE]"
                      title="Edit deadline"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="p-1.5 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE]"
                      title="Delete deadline"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
