import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  FolderPlus,
  Menu,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomConceptNode,
  CustomGraphLink,
  DeadlineItem,
  Folder,
  FolderColorId,
  FolderType,
  GuideItem,
  MeetingLogItem,
  PaperReviewItem,
  PaperStatus,
  ThesisItem,
  TodoItem,
  TodoPriority,
  WorkspaceData,
} from './types';
import { FOLDER_COLORS, FOLDER_TYPES } from './constants';
import { SEED_DATA } from './seedData';
import {
  createId,
  getDescendantFolderIds,
  getFolderBreadcrumb,
  todayISO,
} from './utils';
import { getItemDisplayTitle } from './graphUtils';
import { Sidebar } from './components/Sidebar';
import { FolderModal } from './components/FolderModal';
import { FolderIcon } from './components/FolderIcon';
import { CommandPalette } from './components/CommandPalette';
import { OverviewView } from './components/views/OverviewView';
import { PaperReviewView } from './components/views/PaperReviewView';
import { MeetingLogView } from './components/views/MeetingLogView';
import { GuidesView } from './components/views/GuidesView';
import { DeadlinesView } from './components/views/DeadlinesView';
import { TodosView } from './components/views/TodosView';
import { GraphView } from './components/views/GraphView';
import { VisualizationsView } from './components/views/VisualizationsView';
import { TimeTrackerView } from './components/views/TimeTrackerView';
import { DEFAULT_THESIS_TEXT, ThesisTextView } from './components/views/ThesisTextView';

const STORAGE_KEY = 'folio-thesis-workspace-v1';

function normalizeWorkspace(parsed: WorkspaceData): WorkspaceData {
  return {
    thesisTitle: parsed.thesisTitle || 'My Thesis Workspace',
    folders: parsed.folders,
    items: parsed.items,
    customNodes: Array.isArray(parsed.customNodes) ? parsed.customNodes : [],
    customLinks: Array.isArray(parsed.customLinks) ? parsed.customLinks : [],
    pinnedPositions: parsed.pinnedPositions ?? {},
    timeTracker:
      parsed.timeTracker && Array.isArray(parsed.timeTracker.sessions)
        ? {
            targetHours:
              typeof parsed.timeTracker.targetHours === 'number' &&
              parsed.timeTracker.targetHours > 0
                ? parsed.timeTracker.targetHours
                : 400,
            sessions: parsed.timeTracker.sessions,
          }
        : { targetHours: 400, sessions: [] },
    thesisText:
      parsed.thesisText && Array.isArray(parsed.thesisText.sections)
        ? parsed.thesisText
        : DEFAULT_THESIS_TEXT,
  };
}

function loadLocalWorkspace(): WorkspaceData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DATA;
    const parsed = JSON.parse(raw) as WorkspaceData;
    if (Array.isArray(parsed.folders) && Array.isArray(parsed.items)) {
      return normalizeWorkspace(parsed);
    }
  } catch {
    // Fallback to seed data
  }
  return SEED_DATA;
}

async function saveWorkspaceToDisk(data: WorkspaceData): Promise<boolean> {
  try {
    const res = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const ct = res.headers.get('content-type') || '';
    return res.ok && ct.toLowerCase().includes('application/json');
  } catch {
    return false;
  }
}

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(loadLocalWorkspace);
  const [saveStatus, setSaveStatus] = useState<
    'loading' | 'saving' | 'saved-disk' | 'saved-browser'
  >('loading');
  const [activeView, setActiveView] = useState<
    'overview' | 'graph' | 'visualizations' | 'time-tracker' | 'thesis-text' | 'folder'
  >('overview');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [graphFocusNodeId, setGraphFocusNodeId] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHydratedRef = useRef(false);
  const latestWorkspaceRef = useRef(workspace);
  latestWorkspaceRef.current = workspace;

  // Folder Modal state
  const [folderModal, setFolderModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    initialFolder: Folder | null;
    defaultParentId: string | null;
  }>({
    isOpen: false,
    mode: 'create',
    initialFolder: null,
    defaultParentId: null,
  });

  // Delete folder confirmation state
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);

  // Hydrate from disk on startup (and auto-migrate existing browser localStorage data to disk on first run)
  useEffect(() => {
    let cancelled = false;

    async function hydrateFromDisk() {
      try {
        const res = await fetch('/api/workspace');
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.toLowerCase().includes('application/json')) {
          throw new Error('API unavailable');
        }
        const payload = (await res.json()) as {
          exists: boolean;
          data: WorkspaceData | null;
        };

        if (cancelled) return;

        if (
          payload.exists &&
          payload.data &&
          Array.isArray(payload.data.folders) &&
          Array.isArray(payload.data.items)
        ) {
          const normalized = normalizeWorkspace(payload.data);
          setWorkspace(normalized);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } catch {
            // Ignore storage quota errors
          }
          isHydratedRef.current = true;
          setSaveStatus('saved-disk');
        } else {
          // First time running with disk persistence: migrate existing localStorage/seed data to disk immediately
          const initial = latestWorkspaceRef.current;
          const ok = await saveWorkspaceToDisk(initial);
          if (!cancelled) {
            isHydratedRef.current = true;
            setSaveStatus(ok ? 'saved-disk' : 'saved-browser');
          }
        }
      } catch {
        if (!cancelled) {
          isHydratedRef.current = true;
          setSaveStatus('saved-browser');
        }
      }
    }

    hydrateFromDisk();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every change to both localStorage (instant) and disk (debounced atomic write)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors
    }

    if (!isHydratedRef.current) return;

    setSaveStatus('saving');
    const timer = window.setTimeout(async () => {
      const ok = await saveWorkspaceToDisk(workspace);
      setSaveStatus(ok ? 'saved-disk' : 'saved-browser');
    }, 300);

    return () => window.clearTimeout(timer);
  }, [workspace]);

  // Flush immediately to disk if the user closes the tab or switches away right after editing
  useEffect(() => {
    const flushToDisk = () => {
      if (!isHydratedRef.current) return;
      try {
        const blob = new Blob([JSON.stringify(latestWorkspaceRef.current)], {
          type: 'application/json',
        });
        navigator.sendBeacon('/api/workspace', blob);
      } catch {
        // Ignore
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushToDisk();
      }
    };

    window.addEventListener('beforeunload', flushToDisk);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushToDisk);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const activeFolder = useMemo(
    () => workspace.folders.find((f) => f.id === selectedFolderId) ?? null,
    [workspace.folders, selectedFolderId]
  );

  const breadcrumbs = useMemo(
    () => (activeFolder ? getFolderBreadcrumb(workspace.folders, activeFolder.id) : []),
    [workspace.folders, activeFolder]
  );

  const childSubfolders = useMemo(
    () => (activeFolder ? workspace.folders.filter((f) => f.parentId === activeFolder.id) : []),
    [workspace.folders, activeFolder]
  );

  const activeItems = useMemo(
    () => (activeFolder ? workspace.items.filter((i) => i.folderId === activeFolder.id) : []),
    [workspace.items, activeFolder]
  );

  // Search across all items
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return workspace.items.filter((item) => {
      switch (item.type) {
        case 'paper-review':
          return (
            item.title.toLowerCase().includes(q) ||
            item.author.toLowerCase().includes(q) ||
            item.tags.some((t) => t.toLowerCase().includes(q)) ||
            item.summary.toLowerCase().includes(q)
          );
        case 'meeting-log':
          return (
            item.title.toLowerCase().includes(q) ||
            item.attendees.toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            item.todo.toLowerCase().includes(q)
          );
        case 'guides':
          return (
            item.title.toLowerCase().includes(q) ||
            item.content.toLowerCase().includes(q)
          );
        case 'deadlines':
          return (
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            item.date.toLowerCase().includes(q)
          );
        case 'todos':
          return (
            item.name.toLowerCase().includes(q) ||
            item.tags.some((t) => t.toLowerCase().includes(q)) ||
            item.priority.toLowerCase().includes(q)
          );
      }
    });
  }, [searchQuery, workspace.items]);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateToFolder = (folderId: string, itemId: string | null = null) => {
    setSelectedFolderId(folderId);
    setFocusedItemId(itemId);
    setActiveView('folder');
    setSearchQuery('');
  };

  const navigateToItem = (item: ThesisItem) => {
    navigateToFolder(item.folderId, item.id);
  };

  const openWikiLink = (targetTitle: string) => {
    const targetLower = targetTitle.trim().toLowerCase();
    const matched = workspace.items.find(
      (it) => getItemDisplayTitle(it).trim().toLowerCase() === targetLower
    );
    if (matched) {
      navigateToItem(matched);
    } else {
      setSearchQuery(targetTitle);
    }
  };

  const openGraphView = (focusNodeId?: string) => {
    setGraphFocusNodeId(focusNodeId ?? null);
    setActiveView('graph');
    setSearchQuery('');
  };

  // Custom Mind-Map Concept & Link CRUD
  const addConceptNode = (data: {
    label: string;
    note: string;
    color: FolderColorId;
    tags: string[];
  }): CustomConceptNode => {
    const concept: CustomConceptNode = {
      id: createId('concept'),
      label: data.label,
      note: data.note || undefined,
      color: data.color,
      tags: data.tags,
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      customNodes: [...(prev.customNodes ?? []), concept],
    }));
    return concept;
  };

  const deleteConceptNode = (conceptId: string) => {
    const fullId = `concept:${conceptId}`;
    setWorkspace((prev) => ({
      ...prev,
      customNodes: (prev.customNodes ?? []).filter((c) => c.id !== conceptId),
      customLinks: (prev.customLinks ?? []).filter(
        (l) => l.source !== fullId && l.target !== fullId
      ),
    }));
  };

  const addCustomLink = (source: string, target: string, label: string) => {
    if (!source || !target || source === target) return;
    const link: CustomGraphLink = {
      id: createId('lnk'),
      source,
      target,
      label: label || undefined,
      createdAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      customLinks: [...(prev.customLinks ?? []), link],
    }));
  };

  const deleteCustomLink = (linkId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      customLinks: (prev.customLinks ?? []).filter((l) => l.id !== linkId),
    }));
  };

  // Folder CRUD
  const openCreateFolder = (parentId: string | null) => {
    setFolderModal({
      isOpen: true,
      mode: 'create',
      initialFolder: null,
      defaultParentId: parentId,
    });
  };

  const openEditFolder = (folder: Folder) => {
    setFolderModal({
      isOpen: true,
      mode: 'edit',
      initialFolder: folder,
      defaultParentId: folder.parentId,
    });
  };

  const handleSaveFolder = (data: {
    name: string;
    type: FolderType;
    color: FolderColorId;
    parentId: string | null;
  }) => {
    if (folderModal.mode === 'create') {
      const newFolder: Folder = {
        id: createId('fld'),
        name: data.name,
        type: data.type,
        color: data.color,
        parentId: data.parentId,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        folders: [...prev.folders, newFolder],
      }));
      setSelectedFolderId(newFolder.id);
      setActiveView('folder');
      setFocusedItemId(null);
      setSearchQuery('');
    } else if (folderModal.initialFolder) {
      const targetId = folderModal.initialFolder.id;
      setWorkspace((prev) => ({
        ...prev,
        folders: prev.folders.map((f) =>
          f.id === targetId
            ? {
                ...f,
                name: data.name,
                color: data.color,
                parentId: data.parentId,
              }
            : f
        ),
      }));
    }
  };

  const confirmDeleteFolder = () => {
    if (!folderToDelete) return;
    const descendantIds = getDescendantFolderIds(workspace.folders, folderToDelete.id);
    const idsToRemove = new Set([folderToDelete.id, ...descendantIds]);

    setWorkspace((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => !idsToRemove.has(f.id)),
      items: prev.items.filter((i) => !idsToRemove.has(i.folderId)),
    }));

    if (selectedFolderId && idsToRemove.has(selectedFolderId)) {
      setSelectedFolderId(null);
      setActiveView('overview');
    }
    setFolderToDelete(null);
  };

  // Item CRUD
  const updateItem = (updated: ThesisItem) => {
    setWorkspace((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
  };

  const deleteItem = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const addPaperReview = (status: PaperStatus = 'to-complete'): PaperReviewItem => {
    const item: PaperReviewItem = {
      id: createId('pr'),
      folderId: activeFolder!.id,
      type: 'paper-review',
      title: 'Untitled Paper Review',
      author: '',
      tags: [],
      summary: '## Summary\n\nKey findings and relevance to my thesis...\n',
      status,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, items: [item, ...prev.items] }));
    return item;
  };

  const addMeetingLog = (): MeetingLogItem => {
    const item: MeetingLogItem = {
      id: createId('ml'),
      folderId: activeFolder!.id,
      type: 'meeting-log',
      date: todayISO(),
      title: 'New Meeting Log',
      attendees: '',
      summary: '',
      todo: '',
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, items: [item, ...prev.items] }));
    return item;
  };

  const addGuide = (): GuideItem => {
    const item: GuideItem = {
      id: createId('gd'),
      folderId: activeFolder!.id,
      type: 'guides',
      title: 'Untitled Guide',
      content: '# Guide Title\n\nWrite your notes, steps, or reference snippets here...\n',
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, items: [item, ...prev.items] }));
    return item;
  };

  const addDeadline = (data: { title: string; date: string; subtitle: string }) => {
    const item: DeadlineItem = {
      id: createId('dl'),
      folderId: activeFolder!.id,
      type: 'deadlines',
      title: data.title,
      date: data.date,
      subtitle: data.subtitle,
      completed: false,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, items: [...prev.items, item] }));
  };

  const addTodo = (data: {
    name: string;
    estimatedTime: string;
    tags: string[];
    priority: TodoPriority;
  }) => {
    const item: TodoItem = {
      id: createId('td'),
      folderId: activeFolder!.id,
      type: 'todos',
      name: data.name,
      estimatedTime: data.estimatedTime,
      tags: data.tags,
      priority: data.priority,
      completed: false,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, items: [item, ...prev.items] }));
  };

  // Export / Import
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thesis-workspace-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkspaceData;
        if (Array.isArray(parsed.folders) && Array.isArray(parsed.items)) {
          setWorkspace(normalizeWorkspace(parsed));
          setSelectedFolderId(null);
          setActiveView('overview');
          setSearchQuery('');
        }
      } catch {
        alert('Could not import file: invalid JSON format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getItemTitle = (item: ThesisItem): string => {
    if (item.type === 'todos') return item.name;
    return item.title || 'Untitled';
  };

  const deleteDescendantsCount = folderToDelete
    ? getDescendantFolderIds(workspace.folders, folderToDelete.id).length
    : 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FAF9F6] text-[#1A1A18]">
      {/* Desktop Sidebar */}
      <div className="hidden md:block h-full">
        <Sidebar
          thesisTitle={workspace.thesisTitle}
          onChangeThesisTitle={(thesisTitle) =>
            setWorkspace((prev) => ({ ...prev, thesisTitle }))
          }
          folders={workspace.folders}
          items={workspace.items}
          activeView={activeView}
          selectedFolderId={selectedFolderId}
          searchQuery={searchQuery}
          saveStatus={saveStatus}
          onSearchChange={setSearchQuery}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onSelectHome={() => {
            setActiveView('overview');
            setSelectedFolderId(null);
            setSearchQuery('');
          }}
          onSelectThesisText={() => {
            setActiveView('thesis-text');
            setSearchQuery('');
          }}
          onSelectTimeTracker={() => {
            setActiveView('time-tracker');
            setSearchQuery('');
          }}
          onSelectGraph={() => openGraphView()}
          onSelectVisualizations={() => {
            setActiveView('visualizations');
            setSearchQuery('');
          }}
          onSelectFolder={(id) => navigateToFolder(id)}
          onCreateFolder={openCreateFolder}
          onEditFolder={openEditFolder}
          onDeleteFolder={setFolderToDelete}
          onExportData={handleExport}
          onImportData={handleImport}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/25 backdrop-blur-[1px] flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            <Sidebar
              thesisTitle={workspace.thesisTitle}
              onChangeThesisTitle={(thesisTitle) =>
                setWorkspace((prev) => ({ ...prev, thesisTitle }))
              }
              folders={workspace.folders}
              items={workspace.items}
              activeView={activeView}
              selectedFolderId={selectedFolderId}
              searchQuery={searchQuery}
              saveStatus={saveStatus}
              onSearchChange={setSearchQuery}
              onOpenCommandPalette={() => {
                setMobileMenuOpen(false);
                setCommandPaletteOpen(true);
              }}
              onSelectHome={() => {
                setActiveView('overview');
                setSelectedFolderId(null);
                setSearchQuery('');
                setMobileMenuOpen(false);
              }}
              onSelectThesisText={() => {
                setActiveView('thesis-text');
                setSearchQuery('');
                setMobileMenuOpen(false);
              }}
              onSelectTimeTracker={() => {
                setActiveView('time-tracker');
                setSearchQuery('');
                setMobileMenuOpen(false);
              }}
              onSelectGraph={() => {
                setMobileMenuOpen(false);
                openGraphView();
              }}
              onSelectVisualizations={() => {
                setActiveView('visualizations');
                setSearchQuery('');
                setMobileMenuOpen(false);
              }}
              onSelectFolder={(id) => {
                navigateToFolder(id);
                setMobileMenuOpen(false);
              }}
              onCreateFolder={(pid) => {
                setMobileMenuOpen(false);
                openCreateFolder(pid);
              }}
              onEditFolder={(f) => {
                setMobileMenuOpen(false);
                openEditFolder(f);
              }}
              onDeleteFolder={(f) => {
                setMobileMenuOpen(false);
                setFolderToDelete(f);
              }}
              onExportData={handleExport}
              onImportData={handleImport}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile topbar */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#E7E5DF] bg-[#F5F4F0]">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 rounded-lg text-[#4A4945] hover:bg-[#EAE8E1]"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <span className="text-sm font-medium text-[#1A1A18] truncate">
            {activeFolder ? activeFolder.name : workspace.thesisTitle}
          </span>
          <div className="w-7" />
        </div>

        <div className="flex-1 overflow-y-auto px-6 md:px-10 py-8">
          {searchQuery.trim() ? (
            /* Global Search Results */
            <div className="max-w-4xl space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Search size={16} className="text-[#8A8882]" />
                  <h1 className="font-serif text-2xl font-medium text-[#1A1A18]">
                    Results for “{searchQuery.trim()}”
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 text-xs text-[#6E6D68] hover:text-[#1A1A18]"
                >
                  <X size={13} /> Clear search
                </button>
              </div>

              {searchResults.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFDDD6] bg-white/50 p-10 text-center text-sm text-[#7A7872]">
                  No matching papers, meetings, guides, deadlines, or TODOs found.
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResults.map((item) => {
                    const folder = workspace.folders.find((f) => f.id === item.folderId);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          navigateToItem(item);
                        }}
                        className="w-full text-left flex items-center justify-between gap-4 rounded-xl border border-[#E7E5DF] bg-white px-4 py-3.5 hover:border-[#CFCBC2] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {folder && (
                            <FolderIcon
                              type={folder.type}
                              color={folder.color}
                              size={14}
                              withBadge
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#1A1A18] truncate">
                              {getItemTitle(item)}
                            </div>
                            <div className="text-xs text-[#7A7872]">
                              {folder ? folder.name : 'Folder'} · {FOLDER_TYPES[item.type].label}
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={14} className="text-[#A3A19A] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeView === 'thesis-text' ? (
            <ThesisTextView
              thesisTitle={workspace.thesisTitle}
              thesisText={workspace.thesisText ?? DEFAULT_THESIS_TEXT}
              onChange={(thesisText) => setWorkspace((prev) => ({ ...prev, thesisText }))}
            />
          ) : activeView === 'time-tracker' ? (
            <TimeTrackerView
              workspace={workspace}
              timeTracker={workspace.timeTracker ?? { targetHours: 400, sessions: [] }}
              onChange={(timeTracker) => setWorkspace((prev) => ({ ...prev, timeTracker }))}
            />
          ) : activeView === 'graph' ? (
            <GraphView
              workspace={workspace}
              initialFocusNodeId={graphFocusNodeId}
              onNavigateToItem={navigateToItem}
              onSelectFolder={(id) => navigateToFolder(id)}
              onAddConcept={addConceptNode}
              onDeleteConcept={deleteConceptNode}
              onAddCustomLink={addCustomLink}
              onDeleteCustomLink={deleteCustomLink}
            />
          ) : activeView === 'visualizations' ? (
            <VisualizationsView
              workspace={workspace}
              onOpenGraph={(focusId) => openGraphView(focusId)}
              onNavigateToItem={navigateToItem}
            />
          ) : !activeFolder ? (
            /* Overview */
            <OverviewView
              thesisTitle={workspace.thesisTitle}
              folders={workspace.folders}
              items={workspace.items}
              onSelectFolder={(id) => navigateToFolder(id)}
              onCreateFolder={() => openCreateFolder(null)}
            />
          ) : (
            /* Active Folder View */
            <div className="max-w-6xl space-y-6">
              {/* Breadcrumb */}
              <nav className="flex items-center gap-1.5 text-xs text-[#8A8882] flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('overview');
                    setSelectedFolderId(null);
                  }}
                  className="hover:text-[#1A1A18] transition-colors"
                >
                  Overview
                </button>
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={crumb.id}>
                      <ChevronRight size={12} className="text-[#C4C2BA]" />
                      {isLast ? (
                        <span className="text-[#1A1A18] font-medium">{crumb.name}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSelectedFolderId(crumb.id)}
                          className="hover:text-[#1A1A18] transition-colors"
                        >
                          {crumb.name}
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </nav>

              {/* Folder Header */}
              <div className="flex items-start justify-between gap-4 flex-wrap pb-5 border-b border-[#ECEAE4]">
                <div className="flex items-center gap-3.5">
                  <FolderIcon
                    type={activeFolder.type}
                    color={activeFolder.color}
                    size={20}
                    withBadge
                  />
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="font-serif text-3xl font-medium tracking-[-0.015em] text-[#1A1A18]">
                        {activeFolder.name}
                      </h1>
                      <span
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: FOLDER_COLORS[activeFolder.color].softBg,
                          borderColor: FOLDER_COLORS[activeFolder.color].border,
                          color: FOLDER_COLORS[activeFolder.color].text,
                        }}
                      >
                        {FOLDER_TYPES[activeFolder.type].label}
                      </span>
                    </div>
                    <p className="text-xs text-[#7A7872] mt-1">
                      {FOLDER_TYPES[activeFolder.type].description}
                    </p>
                  </div>
                </div>

                {/* Folder Actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openCreateFolder(activeFolder.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#4A4945] hover:text-[#1A1A18] hover:border-[#CFCBC2] transition-colors"
                  >
                    <FolderPlus size={13} />
                    <span>Subfolder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditFolder(activeFolder)}
                    className="p-2 rounded-lg border border-[#E5E3DC] bg-white text-[#6E6D68] hover:text-[#1A1A18] hover:border-[#CFCBC2] transition-colors"
                    title="Edit folder"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFolderToDelete(activeFolder)}
                    className="p-2 rounded-lg border border-[#E5E3DC] bg-white text-[#6E6D68] hover:text-[#B54635] hover:border-[#EED5CD] hover:bg-[#FDF1EE] transition-colors"
                    title="Delete folder"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Nested Subfolders Strip */}
              {childSubfolders.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] uppercase tracking-[0.06em] text-[#8E8C85] mr-1">
                    Subfolders
                  </span>
                  {childSubfolders.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedFolderId(sub.id)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E7E5DF] bg-white hover:border-[#CFCBC2] text-xs font-medium text-[#2C2B28] transition-colors"
                    >
                      <FolderIcon type={sub.type} color={sub.color} size={13} />
                      <span>{sub.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Folder Type View */}
              {activeFolder.type === 'paper-review' && (
                <PaperReviewView
                  folder={activeFolder}
                  items={activeItems as PaperReviewItem[]}
                  workspace={workspace}
                  initialItemId={focusedItemId}
                  onAdd={addPaperReview}
                  onUpdate={updateItem}
                  onDelete={deleteItem}
                  onNavigateToItem={navigateToItem}
                  onOpenWikiLink={openWikiLink}
                  onOpenInGraph={(nid) => openGraphView(nid)}
                />
              )}

              {activeFolder.type === 'meeting-log' && (
                <MeetingLogView
                  folder={activeFolder}
                  items={activeItems as MeetingLogItem[]}
                  workspace={workspace}
                  initialItemId={focusedItemId}
                  onAdd={addMeetingLog}
                  onUpdate={updateItem}
                  onDelete={deleteItem}
                  onNavigateToItem={navigateToItem}
                  onOpenInGraph={(nid) => openGraphView(nid)}
                />
              )}

              {activeFolder.type === 'guides' && (
                <GuidesView
                  folder={activeFolder}
                  items={activeItems as GuideItem[]}
                  workspace={workspace}
                  initialItemId={focusedItemId}
                  onAdd={addGuide}
                  onUpdate={updateItem}
                  onDelete={deleteItem}
                  onNavigateToItem={navigateToItem}
                  onOpenWikiLink={openWikiLink}
                  onOpenInGraph={(nid) => openGraphView(nid)}
                />
              )}

              {activeFolder.type === 'deadlines' && (
                <DeadlinesView
                  folder={activeFolder}
                  items={activeItems as DeadlineItem[]}
                  onAdd={addDeadline}
                  onUpdate={updateItem}
                  onDelete={deleteItem}
                />
              )}

              {activeFolder.type === 'todos' && (
                <TodosView
                  folder={activeFolder}
                  items={activeItems as TodoItem[]}
                  onAdd={addTodo}
                  onUpdate={updateItem}
                  onDelete={deleteItem}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        workspace={workspace}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectHome={() => {
          setActiveView('overview');
          setSelectedFolderId(null);
          setSearchQuery('');
        }}
        onSelectThesisText={() => {
          setActiveView('thesis-text');
          setSearchQuery('');
        }}
        onSelectTimeTracker={() => {
          setActiveView('time-tracker');
          setSearchQuery('');
        }}
        onSelectGraph={(focusId) => openGraphView(focusId)}
        onSelectVisualizations={() => {
          setActiveView('visualizations');
          setSearchQuery('');
        }}
        onSelectFolder={(id) => navigateToFolder(id)}
        onSelectItem={navigateToItem}
      />

      {/* Folder Create / Edit Modal */}
      <FolderModal
        isOpen={folderModal.isOpen}
        mode={folderModal.mode}
        initialFolder={folderModal.initialFolder}
        defaultParentId={folderModal.defaultParentId}
        folders={workspace.folders}
        onClose={() => setFolderModal((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveFolder}
      />

      {/* Delete Folder Confirmation Modal */}
      {folderToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] p-4"
          onClick={() => setFolderToDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#E7E5DF] shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-[15px] font-medium text-[#1A1A18]">
                Delete “{folderToDelete.name}”?
              </h3>
              <p className="text-xs text-[#6E6D68] mt-1.5 leading-relaxed">
                This will permanently remove this folder
                {deleteDescendantsCount > 0
                  ? ` along with ${deleteDescendantsCount} nested ${
                      deleteDescendantsCount === 1 ? 'subfolder' : 'subfolders'
                    }`
                  : ''}{' '}
                and all items inside.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFolderToDelete(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#6E6D68] hover:bg-[#F3F2EE]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteFolder}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[#B54635] text-white hover:bg-[#993829] transition-colors"
              >
                Delete Folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
