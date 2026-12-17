import { FolderColorId, FolderType, TodoPriority } from './types';

export interface FolderColorMeta {
  id: FolderColorId;
  label: string;
  hex: string;
  softBg: string;
  border: string;
  text: string;
}

export const FOLDER_COLORS: Record<FolderColorId, FolderColorMeta> = {
  stone: {
    id: 'stone',
    label: 'Stone',
    hex: '#78716C',
    softBg: '#F4F3F0',
    border: '#E4E2DC',
    text: '#57534E',
  },
  sage: {
    id: 'sage',
    label: 'Sage',
    hex: '#557A63',
    softBg: '#EFF5F1',
    border: '#D5E5DB',
    text: '#3D5E4A',
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    hex: '#4C6882',
    softBg: '#EEF3F7',
    border: '#D3DFE9',
    text: '#39526A',
  },
  amber: {
    id: 'amber',
    label: 'Ochre',
    hex: '#B47B2B',
    softBg: '#FBF5EA',
    border: '#EDE0C5',
    text: '#8D5E1E',
  },
  terracotta: {
    id: 'terracotta',
    label: 'Terracotta',
    hex: '#B55B42',
    softBg: '#FBF0EC',
    border: '#EED5CD',
    text: '#8F422D',
  },
  plum: {
    id: 'plum',
    label: 'Plum',
    hex: '#775982',
    softBg: '#F5F0F7',
    border: '#E3D6E8',
    text: '#5D4367',
  },
  teal: {
    id: 'teal',
    label: 'Teal',
    hex: '#3A7878',
    softBg: '#EDF6F6',
    border: '#CDE4E4',
    text: '#2B5D5D',
  },
  rose: {
    id: 'rose',
    label: 'Rose',
    hex: '#A6566A',
    softBg: '#FAF0F2',
    border: '#ECD5DB',
    text: '#833F50',
  },
};

export const FOLDER_COLOR_LIST: FolderColorMeta[] = Object.values(FOLDER_COLORS);

export interface FolderTypeMeta {
  type: FolderType;
  label: string;
  shortLabel: string;
  description: string;
  defaultColor: FolderColorId;
  itemNoun: string;
}

export const FOLDER_TYPES: Record<FolderType, FolderTypeMeta> = {
  'paper-review': {
    type: 'paper-review',
    label: 'Paper Review',
    shortLabel: 'Papers',
    description: 'Title, author, tags, and Markdown summary',
    defaultColor: 'slate',
    itemNoun: 'paper review',
  },
  'meeting-log': {
    type: 'meeting-log',
    label: 'Meeting Log',
    shortLabel: 'Meetings',
    description: 'Date, title, attendees, summary, and to-dos',
    defaultColor: 'sage',
    itemNoun: 'meeting log',
  },
  guides: {
    type: 'guides',
    label: 'Guides',
    shortLabel: 'Guides',
    description: 'Title and structured Markdown reference notes',
    defaultColor: 'plum',
    itemNoun: 'guide',
  },
  deadlines: {
    type: 'deadlines',
    label: 'Deadlines & Tasks',
    shortLabel: 'Deadlines',
    description: 'Title, target date, and subtitle milestones',
    defaultColor: 'terracotta',
    itemNoun: 'deadline',
  },
  todos: {
    type: 'todos',
    label: 'TODOs',
    shortLabel: 'TODOs',
    description: 'Task name, estimated time, tags, and priority',
    defaultColor: 'amber',
    itemNoun: 'task',
  },
};

export const FOLDER_TYPE_LIST: FolderTypeMeta[] = Object.values(FOLDER_TYPES);

export const PRIORITY_META: Record<
  TodoPriority,
  { label: string; dot: string; bg: string; text: string; rank: number }
> = {
  urgent: {
    label: 'Urgent',
    dot: '#C2412D',
    bg: '#FDF1EE',
    text: '#9B3222',
    rank: 4,
  },
  high: {
    label: 'High',
    dot: '#B47B2B',
    bg: '#FBF5EA',
    text: '#8B5D1C',
    rank: 3,
  },
  medium: {
    label: 'Medium',
    dot: '#4C6882',
    bg: '#EEF3F7',
    text: '#39526A',
    rank: 2,
  },
  low: {
    label: 'Low',
    dot: '#8C8982',
    bg: '#F3F2EE',
    text: '#5E5C57',
    rank: 1,
  },
};
