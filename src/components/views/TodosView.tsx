import React, { useState } from 'react';
import { Check, CheckSquare, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Folder, TodoItem, TodoPriority } from '../../types';
import { FOLDER_COLORS, PRIORITY_META } from '../../constants';
import { parseTagsInput } from '../../utils';

interface TodosViewProps {
  folder: Folder;
  items: TodoItem[];
  onAdd: (data: {
    name: string;
    estimatedTime: string;
    tags: string[];
    priority: TodoPriority;
  }) => void;
  onUpdate: (item: TodoItem) => void;
  onDelete: (id: string) => void;
}

const PRIORITIES: TodoPriority[] = ['low', 'medium', 'high', 'urgent'];

export const TodosView: React.FC<TodosViewProps> = ({
  folder,
  items,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [estimatedTime, setEstimatedTime] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [filterPriority, setFilterPriority] = useState<TodoPriority | 'all'>('all');
  const [hideCompleted, setHideCompleted] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    estimatedTime: string;
    tagsRaw: string;
    priority: TodoPriority;
  }>({ name: '', estimatedTime: '', tagsRaw: '', priority: 'medium' });

  const colorMeta = FOLDER_COLORS[folder.color];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      estimatedTime: estimatedTime.trim() || '30m',
      tags: parseTagsInput(tagsRaw),
      priority,
    });
    setName('');
    setEstimatedTime('');
    setTagsRaw('');
    setPriority('medium');
  };

  const startEdit = (item: TodoItem) => {
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      estimatedTime: item.estimatedTime,
      tagsRaw: item.tags.join(', '),
      priority: item.priority,
    });
  };

  const saveEdit = (item: TodoItem) => {
    if (!editDraft.name.trim()) return;
    onUpdate({
      ...item,
      name: editDraft.name.trim(),
      estimatedTime: editDraft.estimatedTime.trim(),
      tags: parseTagsInput(editDraft.tagsRaw),
      priority: editDraft.priority,
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
  };

  const visibleItems = items
    .filter((item) => (filterPriority === 'all' ? true : item.priority === filterPriority))
    .filter((item) => (hideCompleted ? !item.completed : true))
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return PRIORITY_META[b.priority].rank - PRIORITY_META[a.priority].rank;
    });

  const openCount = items.filter((i) => !i.completed).length;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Add TODO form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-[#E7E5DF] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
      >
        <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8A8882] mb-3">
          Add Task
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Task name"
            required
            className="md:col-span-5 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
          <input
            type="text"
            value={estimatedTime}
            onChange={(e) => setEstimatedTime(e.target.value)}
            placeholder="Est. time (e.g., 45m, 2h)"
            className="md:col-span-2 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
          <input
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="Tags (comma-separated)"
            className="md:col-span-3 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TodoPriority)}
            className="md:col-span-2 rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18] transition-colors"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>Add TODO</span>
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', ...PRIORITIES] as const).map((p) => {
            const active = filterPriority === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setFilterPriority(p)}
                className={`px-2.5 py-1 rounded-full text-xs transition-colors border ${
                  active
                    ? 'bg-[#1A1A18] text-white border-[#1A1A18]'
                    : 'bg-white text-[#6E6D68] border-[#E7E5DF] hover:border-[#CFCBC2]'
                }`}
              >
                {p === 'all' ? `All (${items.length})` : PRIORITY_META[p].label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs text-[#6E6D68]">
          <span>{openCount} remaining</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="rounded accent-[#1A1A18]"
            />
            <span>Hide completed</span>
          </label>
        </div>
      </div>

      {/* Task List */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFDDD6] bg-white/50 p-10 text-center">
          <CheckSquare size={22} className="mx-auto text-[#A3A19A] mb-2" strokeWidth={1.5} />
          <p className="text-sm text-[#6E6D68]">No tasks match this view.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E7E5DF] bg-white divide-y divide-[#F0EEE8] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          {visibleItems.map((item) => {
            const pMeta = PRIORITY_META[item.priority];
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <div key={item.id} className="p-4 bg-[#FCFBF9] space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                      className="md:col-span-5 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
                      placeholder="Task name"
                    />
                    <input
                      type="text"
                      value={editDraft.estimatedTime}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, estimatedTime: e.target.value })
                      }
                      className="md:col-span-2 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
                      placeholder="Est. time"
                    />
                    <input
                      type="text"
                      value={editDraft.tagsRaw}
                      onChange={(e) => setEditDraft({ ...editDraft, tagsRaw: e.target.value })}
                      className="md:col-span-3 rounded-lg border border-[#E7E5DF] bg-white px-3 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
                      placeholder="Tags"
                    />
                    <select
                      value={editDraft.priority}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          priority: e.target.value as TodoPriority,
                        })
                      }
                      className="md:col-span-2 rounded-lg border border-[#E7E5DF] bg-white px-2.5 py-1.5 text-sm text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {PRIORITY_META[p].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs text-[#6E6D68] hover:bg-[#EFECE6]"
                    >
                      <X size={12} /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(item)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium bg-[#1A1A18] text-white"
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
                className={`group flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-[#FAF9F6] ${
                  item.completed ? 'opacity-55' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdate({
                      ...item,
                      completed: !item.completed,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                    item.completed
                      ? 'bg-[#1A1A18] border-[#1A1A18] text-white'
                      : 'border-[#CFCBC2] hover:border-[#1A1A18]'
                  }`}
                  aria-label="Toggle task complete"
                >
                  {item.completed && <Check size={11} strokeWidth={2.5} />}
                </button>

                <div className="flex-1 min-w-0">
                  <div
                    className={`text-sm text-[#1A1A18] ${
                      item.completed ? 'line-through text-[#7A7872]' : 'font-medium'
                    }`}
                  >
                    {item.name}
                  </div>
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: colorMeta.softBg,
                            color: colorMeta.text,
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Estimated Time */}
                {item.estimatedTime && (
                  <div className="inline-flex items-center gap-1 text-xs text-[#6E6D68] bg-[#FAF9F6] border border-[#ECEAE4] px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                    <Clock size={11} className="text-[#9A9890]" />
                    <span>{item.estimatedTime}</span>
                  </div>
                )}

                {/* Priority pill */}
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full shrink-0"
                  style={{ backgroundColor: pMeta.bg, color: pMeta.text }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: pMeta.dot }}
                  />
                  {pMeta.label}
                </span>

                {/* Hover actions */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="p-1.5 rounded-lg text-[#8A8882] hover:text-[#1A1A18] hover:bg-[#EFECE6]"
                    title="Edit task"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="p-1.5 rounded-lg text-[#8A8882] hover:text-[#B54635] hover:bg-[#FDF1EE]"
                    title="Delete task"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
