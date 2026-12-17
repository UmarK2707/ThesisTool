export type FolderType =
  | 'paper-review'
  | 'meeting-log'
  | 'guides'
  | 'deadlines'
  | 'todos';

export type FolderColorId =
  | 'stone'
  | 'sage'
  | 'slate'
  | 'amber'
  | 'terracotta'
  | 'plum'
  | 'teal'
  | 'rose';

export type TodoPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Folder {
  id: string;
  name: string;
  type: FolderType;
  color: FolderColorId;
  parentId: string | null;
  createdAt: string;
}

export type PaperStatus = 'completed' | 'to-complete';

export interface PaperReviewItem {
  id: string;
  folderId: string;
  type: 'paper-review';
  title: string;
  author: string;
  tags: string[];
  summary: string; // Markdown
  status?: PaperStatus; // Defaults to 'completed' for all existing papers
  updatedAt: string;
}

export interface MeetingLogItem {
  id: string;
  folderId: string;
  type: 'meeting-log';
  date: string;
  title: string;
  attendees: string;
  summary: string;
  todo: string;
  updatedAt: string;
}

export interface GuideItem {
  id: string;
  folderId: string;
  type: 'guides';
  title: string;
  content: string; // Markdown
  updatedAt: string;
}

export interface DeadlineItem {
  id: string;
  folderId: string;
  type: 'deadlines';
  title: string;
  date: string;
  subtitle: string;
  completed: boolean;
  updatedAt: string;
}

export interface TodoItem {
  id: string;
  folderId: string;
  type: 'todos';
  name: string;
  estimatedTime: string;
  tags: string[];
  priority: TodoPriority;
  completed: boolean;
  updatedAt: string;
}

export type ThesisItem =
  | PaperReviewItem
  | MeetingLogItem
  | GuideItem
  | DeadlineItem
  | TodoItem;

export interface CustomConceptNode {
  id: string;
  label: string;
  note?: string;
  color: FolderColorId;
  tags: string[];
  createdAt: string;
}

export interface CustomGraphLink {
  id: string;
  source: string;
  target: string;
  label?: string;
  createdAt: string;
}

export type TimeCategory =
  | 'reading'
  | 'writing'
  | 'experiments'
  | 'meetings'
  | 'planning'
  | 'other';

export interface TimeSession {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  category: TimeCategory;
  note: string;
  createdAt: string;
}

export interface TimeTrackerData {
  targetHours: number; // Total planned hours for thesis (or current phase)
  sessions: TimeSession[];
}

export type ThesisSectionStatus =
  | 'not-started'
  | 'outline'
  | 'drafting'
  | 'review'
  | 'final';

export interface ThesisSection {
  id: string;
  title: string;
  status: ThesisSectionStatus;
  targetWords: number;
  requirements: string; // What this section should have (outline/checklist)
  content: string; // Written section text
  updatedAt: string;
}

export interface ThesisPdfMeta {
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  notes?: string;
}

export interface ThesisTextData {
  overallPlan: string; // High-level thesis structure & guidelines
  pdfMeta?: ThesisPdfMeta | null;
  sections: ThesisSection[];
}

export interface WorkspaceData {
  thesisTitle: string;
  folders: Folder[];
  items: ThesisItem[];
  customNodes?: CustomConceptNode[];
  customLinks?: CustomGraphLink[];
  pinnedPositions?: Record<string, { x: number; y: number }>;
  timeTracker?: TimeTrackerData;
  thesisText?: ThesisTextData;
}
