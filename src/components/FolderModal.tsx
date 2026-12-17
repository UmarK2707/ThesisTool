import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Folder, FolderColorId, FolderType } from '../types';
import { FOLDER_COLOR_LIST, FOLDER_TYPE_LIST, FOLDER_TYPES } from '../constants';
import { FolderIcon } from './FolderIcon';

interface FolderModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialFolder?: Folder | null;
  defaultParentId?: string | null;
  folders: Folder[];
  onClose: () => void;
  onSave: (data: {
    name: string;
    type: FolderType;
    color: FolderColorId;
    parentId: string | null;
  }) => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  isOpen,
  mode,
  initialFolder,
  defaultParentId = null,
  folders,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<FolderType>('paper-review');
  const [color, setColor] = useState<FolderColorId>('slate');
  const [parentId, setParentId] = useState<string | null>(defaultParentId);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && initialFolder) {
      setName(initialFolder.name);
      setType(initialFolder.type);
      setColor(initialFolder.color);
      setParentId(initialFolder.parentId);
    } else {
      const parent = defaultParentId ? folders.find((f) => f.id === defaultParentId) : null;
      const defaultType = parent ? parent.type : 'paper-review';
      setName('');
      setType(defaultType);
      setColor(parent ? parent.color : FOLDER_TYPES[defaultType].defaultColor);
      setParentId(defaultParentId);
    }
  }, [isOpen, mode, initialFolder, defaultParentId, folders]);

  if (!isOpen) return null;

  const handleTypeSelect = (nextType: FolderType) => {
    setType(nextType);
    if (mode === 'create') {
      setColor(FOLDER_TYPES[nextType].defaultColor);
    }
  };

  // Prevent selecting self or descendants as parent when editing
  const forbiddenParentIds = new Set<string>();
  if (mode === 'edit' && initialFolder) {
    forbiddenParentIds.add(initialFolder.id);
    const queue = [initialFolder.id];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const f of folders) {
        if (f.parentId === cur) {
          forbiddenParentIds.add(f.id);
          queue.push(f.id);
        }
      }
    }
  }

  const availableParents = folders.filter((f) => !forbiddenParentIds.has(f.id));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({ name: trimmed, type, color, parentId });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-[#E7E5DF] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ECEAE4]">
          <div className="flex items-center gap-2.5">
            <FolderIcon type={type} color={color} size={15} withBadge />
            <h2 className="text-[15px] font-medium text-[#1A1A18]">
              {mode === 'create'
                ? defaultParentId
                  ? 'New Subfolder'
                  : 'New Folder'
                : 'Edit Folder'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[#8A8882] hover:text-[#1A1A18] hover:bg-[#F3F2EE] transition-colors"
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Folder Name */}
          <div>
            <label className="block text-xs font-medium text-[#6E6D68] mb-1.5">
              Folder Name
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Chapter 2 Literature"
              className="w-full rounded-lg border border-[#E2E0D9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:border-[#1A1A18] focus:bg-white transition-colors"
              required
            />
          </div>

          {/* Folder Type */}
          <div>
            <label className="block text-xs font-medium text-[#6E6D68] mb-1.5">
              Folder Type
              {mode === 'edit' && (
                <span className="ml-1.5 font-normal text-[#9A9890]">
                  (locked for existing folder)
                </span>
              )}
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {FOLDER_TYPE_LIST.map((ft) => {
                const selected = type === ft.type;
                const disabled = mode === 'edit';
                return (
                  <button
                    key={ft.type}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleTypeSelect(ft.type)}
                    className={`flex items-center gap-3 w-full text-left px-3 py-2 rounded-lg border transition-all ${
                      selected
                        ? 'border-[#1A1A18] bg-[#FAF9F6]'
                        : 'border-[#ECEAE4] bg-white hover:border-[#D4D2CA]'
                    } ${disabled && !selected ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <FolderIcon
                      type={ft.type}
                      color={selected ? color : ft.defaultColor}
                      size={15}
                      withBadge
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-[#1A1A18]">
                        {ft.label}
                      </div>
                      <div className="text-[11px] text-[#7A7872] truncate">
                        {ft.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parent Folder */}
          <div>
            <label className="block text-xs font-medium text-[#6E6D68] mb-1.5">
              Parent Folder
            </label>
            <select
              value={parentId ?? ''}
              onChange={(e) => setParentId(e.target.value || null)}
              className="w-full rounded-lg border border-[#E2E0D9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:border-[#1A1A18] focus:bg-white transition-colors"
            >
              <option value="">None (Top-level folder)</option>
              {availableParents.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({FOLDER_TYPES[f.type].shortLabel})
                </option>
              ))}
            </select>
          </div>

          {/* Color Palette */}
          <div>
            <label className="block text-xs font-medium text-[#6E6D68] mb-2">
              Accent Color
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {FOLDER_COLOR_LIST.map((c) => {
                const isSelected = color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    title={c.label}
                    className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs transition-all ${
                      isSelected
                        ? 'border-[#1A1A18] bg-[#FAF9F6] text-[#1A1A18] font-medium'
                        : 'border-[#ECEAE4] bg-white text-[#6E6D68] hover:border-[#CFCBC2]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECEAE4]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#6E6D68] hover:text-[#1A1A18] hover:bg-[#F3F2EE] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
            >
              {mode === 'create' ? 'Create Folder' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
