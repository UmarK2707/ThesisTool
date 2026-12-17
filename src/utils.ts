import { Folder } from './types';

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getDescendantFolderIds(folders: Folder[], rootId: string): string[] {
  const result: string[] = [];
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = folders.filter((f) => f.parentId === current);
    for (const child of children) {
      result.push(child.id);
      queue.push(child.id);
    }
  }
  return result;
}

export function getFolderBreadcrumb(folders: Folder[], folderId: string): Folder[] {
  const trail: Folder[] = [];
  let current = folders.find((f) => f.id === folderId);
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    trail.unshift(current);
    current = current.parentId ? folders.find((f) => f.id === current!.parentId) : undefined;
  }
  return trail;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return 'No date';
  const parsed = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDaysUntil(dateStr: string): { label: string; isPast: boolean; isSoon: boolean } | null {
  if (!dateStr) return null;
  const target = new Date(dateStr + (dateStr.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: `${Math.abs(diffDays)}d overdue`, isPast: true, isSoon: false };
  }
  if (diffDays === 0) {
    return { label: 'Today', isPast: false, isSoon: true };
  }
  if (diffDays === 1) {
    return { label: 'Tomorrow', isPast: false, isSoon: true };
  }
  if (diffDays <= 7) {
    return { label: `In ${diffDays}d`, isPast: false, isSoon: true };
  }
  return { label: `In ${diffDays}d`, isPast: false, isSoon: false };
}

export function parseTagsInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
