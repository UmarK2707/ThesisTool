import { FOLDER_COLORS } from './constants';
import {
  CustomConceptNode,
  CustomGraphLink,
  Folder,
  FolderColorId,
  ThesisItem,
  WorkspaceData,
} from './types';

export type GraphNodeKind =
  | 'paper-review'
  | 'meeting-log'
  | 'guides'
  | 'deadlines'
  | 'todos'
  | 'tag'
  | 'author'
  | 'folder'
  | 'concept';

export type GraphEdgeKind =
  | 'tag'
  | 'author'
  | 'wikilink'
  | 'folder'
  | 'custom';

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  sublabel?: string;
  color: string;
  softBg: string;
  border: string;
  itemId?: string;
  folderId?: string;
  conceptId?: string;
  degree: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: GraphEdgeKind;
  label?: string;
  customLinkId?: string;
}

export interface GraphBuildOptions {
  includePapers: boolean;
  includeGuides: boolean;
  includeMeetings: boolean;
  includeDeadlines: boolean;
  includeTodos: boolean;
  includeTags: boolean;
  includeAuthors: boolean;
  includeFolders: boolean;
  includeConcepts: boolean;
  showOrphans: boolean;
}

export const DEFAULT_GRAPH_OPTIONS: GraphBuildOptions = {
  includePapers: true,
  includeGuides: true,
  includeMeetings: true,
  includeDeadlines: false,
  includeTodos: false,
  includeTags: true,
  includeAuthors: true,
  includeFolders: false,
  includeConcepts: true,
  showOrphans: true,
};

export function getItemDisplayTitle(item: ThesisItem): string {
  if (item.type === 'todos') return item.name || 'Untitled TODO';
  return item.title || 'Untitled';
}

export function getItemSearchableText(item: ThesisItem): string {
  switch (item.type) {
    case 'paper-review':
      return `${item.title}\n${item.author}\n${item.summary}`;
    case 'meeting-log':
      return `${item.title}\n${item.attendees}\n${item.summary}\n${item.todo}`;
    case 'guides':
      return `${item.title}\n${item.content}`;
    case 'deadlines':
      return `${item.title}\n${item.subtitle}`;
    case 'todos':
      return item.name;
  }
}

/**
 * Extracts Obsidian-style [[Wiki Links]] or [[Target|Alias]] from text.
 */
export function extractWikiLinks(text: string): string[] {
  if (!text) return [];
  const results: string[] = [];
  const regex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const target = match[1].trim();
    if (target) results.push(target);
  }
  return Array.from(new Set(results));
}

/**
 * Extracts inline #tags from markdown text (ignoring headings like # Title and hex colors like #fff).
 */
export function extractInlineHashtags(text: string): string[] {
  if (!text) return [];
  // Strip code blocks first
  const cleaned = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  const regex = /(?:^|[\s(])#([a-zA-Z][a-zA-Z0-9_-]{1,32})\b/g;
  const tags: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    const t = match[1].toLowerCase();
    // Skip common hex-like or css-like false positives
    if (!/^[0-9a-f]{3,6}$/i.test(t)) {
      tags.push(t);
    }
  }
  return Array.from(new Set(tags));
}

/**
 * Parses author strings into normalized individual author names.
 * Handles formats like:
 * - "Vaswani, A., Shazeer, N., et al. (2017)"
 * - "Chen, L., Patel, R., & Lindqvist, M. (2025)"
 * - "John Smith, Jane Doe"
 * - "Smith & Doe (2024)"
 */
export function parseAuthors(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  let cleaned = raw
    .replace(/\(\s*\d{4}[a-z]?\s*\)/g, '') // remove (2024)
    .replace(/\bet\s+al\.?/gi, '') // remove et al.
    .replace(/\s+&\s+/g, '; ')
    .replace(/\s+and\s+/gi, '; ')
    .trim();

  if (!cleaned) return [];

  // If formatted like "Last, F., Last2, F2." (initials after comma), group pairs
  const hasInitialPattern = /[A-Za-zÀ-ÿ'-]+,\s*[A-Z]\./.test(cleaned);
  let parts: string[] = [];

  if (hasInitialPattern) {
    // Split on semicolon first, then match "Lastname, Initials" chunks
    const semiChunks = cleaned.split(';');
    for (const chunk of semiChunks) {
      const regex = /([A-Za-zÀ-ÿ'-]+(?:\s+[A-Za-zÀ-ÿ'-]+)?,\s*(?:[A-Z]\.\s*)+)/g;
      const matches = chunk.match(regex);
      if (matches && matches.length > 0) {
        for (const m of matches) {
          parts.push(m.replace(/,\s*$/, '').trim());
        }
      } else {
        const sub = chunk.split(',').map((s) => s.trim()).filter(Boolean);
        parts.push(...sub);
      }
    }
  } else if (cleaned.includes(';')) {
    parts = cleaned.split(';').map((s) => s.trim()).filter(Boolean);
  } else {
    parts = cleaned.split(',').map((s) => s.trim()).filter(Boolean);
  }

  return Array.from(
    new Set(
      parts
        .map((p) => p.replace(/^[,;\s&]+|[,;\s&]+$/g, '').trim())
        .filter((p) => p.length >= 2)
    )
  );
}

export function getItemTags(item: ThesisItem): string[] {
  const explicit =
    item.type === 'paper-review' || item.type === 'todos'
      ? item.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];
  const inline =
    item.type === 'paper-review'
      ? extractInlineHashtags(item.summary)
      : item.type === 'guides'
        ? extractInlineHashtags(item.content)
        : [];
  return Array.from(new Set([...explicit, ...inline]));
}

export function itemNodeId(itemId: string): string {
  return `item:${itemId}`;
}
export function tagNodeId(tag: string): string {
  return `tag:${tag.toLowerCase()}`;
}
export function authorNodeId(author: string): string {
  return `author:${author.toLowerCase()}`;
}
export function folderNodeId(folderId: string): string {
  return `folder:${folderId}`;
}
export function conceptNodeId(conceptId: string): string {
  return `concept:${conceptId}`;
}

export function buildKnowledgeGraph(
  workspace: WorkspaceData,
  options: GraphBuildOptions = DEFAULT_GRAPH_OPTIONS
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const folderMap = new Map<string, Folder>(workspace.folders.map((f) => [f.id, f]));
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  const addEdge = (edge: GraphEdge) => {
    // Deduplicate undirected pairs of same kind
    const pairKey =
      edge.kind === 'custom'
        ? edge.id
        : [edge.source, edge.target].sort().join('::') + '::' + edge.kind;
    if (!edgeMap.has(pairKey) && edge.source !== edge.target) {
      edgeMap.set(pairKey, edge);
    }
  };

  // Map normalized titles -> item for wiki-link resolution
  const titleToItem = new Map<string, ThesisItem>();
  for (const item of workspace.items) {
    const title = getItemDisplayTitle(item).trim().toLowerCase();
    if (title) titleToItem.set(title, item);
  }

  // 1. Folders (optional)
  if (options.includeFolders) {
    for (const folder of workspace.folders) {
      const c = FOLDER_COLORS[folder.color] || FOLDER_COLORS.stone;
      nodeMap.set(folderNodeId(folder.id), {
        id: folderNodeId(folder.id),
        kind: 'folder',
        label: folder.name,
        sublabel: 'Folder',
        color: c.hex,
        softBg: c.softBg,
        border: c.border,
        folderId: folder.id,
        degree: 0,
      });
    }
    for (const folder of workspace.folders) {
      if (folder.parentId && nodeMap.has(folderNodeId(folder.parentId))) {
        addEdge({
          id: `edge-f-${folder.parentId}-${folder.id}`,
          source: folderNodeId(folder.parentId),
          target: folderNodeId(folder.id),
          kind: 'folder',
          label: 'subfolder',
        });
      }
    }
  }

  // 2. Items
  const shouldIncludeItem = (item: ThesisItem): boolean => {
    switch (item.type) {
      case 'paper-review':
        return options.includePapers;
      case 'guides':
        return options.includeGuides;
      case 'meeting-log':
        return options.includeMeetings;
      case 'deadlines':
        return options.includeDeadlines;
      case 'todos':
        return options.includeTodos;
    }
  };

  for (const item of workspace.items) {
    if (!shouldIncludeItem(item)) continue;
    const folder = folderMap.get(item.folderId);
    const colorId: FolderColorId = folder?.color ?? 'stone';
    const c = FOLDER_COLORS[colorId] || FOLDER_COLORS.stone;
    const nid = itemNodeId(item.id);

    nodeMap.set(nid, {
      id: nid,
      kind: item.type,
      label: getItemDisplayTitle(item),
      sublabel: folder ? folder.name : item.type,
      color: c.hex,
      softBg: c.softBg,
      border: c.border,
      itemId: item.id,
      folderId: item.folderId,
      degree: 0,
    });

    if (options.includeFolders && nodeMap.has(folderNodeId(item.folderId))) {
      addEdge({
        id: `edge-in-${item.id}`,
        source: nid,
        target: folderNodeId(item.folderId),
        kind: 'folder',
      });
    }

    // Tags
    if (options.includeTags) {
      const tags = getItemTags(item);
      for (const tag of tags) {
        const tid = tagNodeId(tag);
        if (!nodeMap.has(tid)) {
          nodeMap.set(tid, {
            id: tid,
            kind: 'tag',
            label: `#${tag}`,
            sublabel: 'Topic Tag',
            color: '#557A63',
            softBg: '#EFF5F1',
            border: '#D5E5DB',
            degree: 0,
          });
        }
        addEdge({
          id: `edge-tag-${item.id}-${tag}`,
          source: nid,
          target: tid,
          kind: 'tag',
        });
      }
    }

    // Authors (Paper Reviews)
    if (options.includeAuthors && item.type === 'paper-review' && item.author) {
      const authors = parseAuthors(item.author);
      for (const author of authors) {
        const aid = authorNodeId(author);
        if (!nodeMap.has(aid)) {
          nodeMap.set(aid, {
            id: aid,
            kind: 'author',
            label: author,
            sublabel: 'Author',
            color: '#775982',
            softBg: '#F5F0F7',
            border: '#E3D6E8',
            degree: 0,
          });
        }
        addEdge({
          id: `edge-author-${item.id}-${aid}`,
          source: nid,
          target: aid,
          kind: 'author',
          label: 'authored',
        });
      }
    }
  }

  // 3. Wiki-links between included items
  for (const item of workspace.items) {
    const sourceId = itemNodeId(item.id);
    if (!nodeMap.has(sourceId)) continue;
    const text =
      item.type === 'paper-review'
        ? item.summary
        : item.type === 'guides'
          ? item.content
          : item.type === 'meeting-log'
            ? `${item.summary}\n${item.todo}`
            : '';
    const links = extractWikiLinks(text);
    for (const targetTitle of links) {
      const targetItem = titleToItem.get(targetTitle.toLowerCase());
      if (targetItem) {
        const targetId = itemNodeId(targetItem.id);
        if (nodeMap.has(targetId) && targetId !== sourceId) {
          addEdge({
            id: `edge-wiki-${item.id}-${targetItem.id}`,
            source: sourceId,
            target: targetId,
            kind: 'wikilink',
            label: 'links to',
          });
        }
      }
    }
  }

  // 4. Custom Mind-Map Concept Nodes
  if (options.includeConcepts && workspace.customNodes) {
    for (const concept of workspace.customNodes) {
      const c = FOLDER_COLORS[concept.color] || FOLDER_COLORS.amber;
      const cid = conceptNodeId(concept.id);
      nodeMap.set(cid, {
        id: cid,
        kind: 'concept',
        label: concept.label,
        sublabel: concept.note || 'Mind-Map Topic',
        color: c.hex,
        softBg: c.softBg,
        border: c.border,
        conceptId: concept.id,
        degree: 0,
      });

      if (options.includeTags && concept.tags) {
        for (const rawTag of concept.tags) {
          const tag = rawTag.trim().toLowerCase();
          if (!tag) continue;
          const tid = tagNodeId(tag);
          if (!nodeMap.has(tid)) {
            nodeMap.set(tid, {
              id: tid,
              kind: 'tag',
              label: `#${tag}`,
              sublabel: 'Topic Tag',
              color: '#557A63',
              softBg: '#EFF5F1',
              border: '#D5E5DB',
              degree: 0,
            });
          }
          addEdge({
            id: `edge-ctag-${concept.id}-${tag}`,
            source: cid,
            target: tid,
            kind: 'tag',
          });
        }
      }
    }
  }

  // 5. Custom Mind-Map Links
  if (workspace.customLinks) {
    for (const link of workspace.customLinks) {
      if (nodeMap.has(link.source) && nodeMap.has(link.target)) {
        addEdge({
          id: `edge-custom-${link.id}`,
          source: link.source,
          target: link.target,
          kind: 'custom',
          label: link.label || 'linked',
          customLinkId: link.id,
        });
      }
    }
  }

  // Compute degree counts
  const edges = Array.from(edgeMap.values());
  for (const e of edges) {
    const s = nodeMap.get(e.source);
    const t = nodeMap.get(e.target);
    if (s) s.degree += 1;
    if (t) t.degree += 1;
  }

  let nodes = Array.from(nodeMap.values());
  if (!options.showOrphans) {
    const keepIds = new Set(nodes.filter((n) => n.degree > 0).map((n) => n.id));
    nodes = nodes.filter((n) => keepIds.has(n.id));
  }

  return { nodes, edges };
}

export interface ItemConnections {
  directBacklinks: Array<{ item: ThesisItem; reason: string }>;
  outgoingLinks: Array<{ item: ThesisItem; reason: string }>;
  sharedTagItems: Array<{ item: ThesisItem; sharedTags: string[] }>;
  sharedAuthorItems: Array<{ item: ThesisItem; sharedAuthors: string[] }>;
}

/**
 * Computes Obsidian-style Backlinks, Outgoing Links, Shared-Tag Notes, and Shared-Author Papers for a given item.
 */
export function getItemConnections(
  workspace: WorkspaceData,
  targetItem: ThesisItem
): ItemConnections {
  const targetTitleLower = getItemDisplayTitle(targetItem).trim().toLowerCase();
  const targetNodeId = itemNodeId(targetItem.id);
  const targetTags = new Set(getItemTags(targetItem));
  const targetAuthors = new Set(
    targetItem.type === 'paper-review' ? parseAuthors(targetItem.author).map((a) => a.toLowerCase()) : []
  );

  const itemById = new Map(workspace.items.map((i) => [i.id, i]));
  const titleToItem = new Map<string, ThesisItem>();
  for (const it of workspace.items) {
    const t = getItemDisplayTitle(it).trim().toLowerCase();
    if (t) titleToItem.set(t, it);
  }

  const directBacklinks: Array<{ item: ThesisItem; reason: string }> = [];
  const outgoingLinks: Array<{ item: ThesisItem; reason: string }> = [];
  const sharedTagItems: Array<{ item: ThesisItem; sharedTags: string[] }> = [];
  const sharedAuthorItems: Array<{ item: ThesisItem; sharedAuthors: string[] }> = [];

  // Outgoing wiki-links from targetItem
  const targetText =
    targetItem.type === 'paper-review'
      ? targetItem.summary
      : targetItem.type === 'guides'
        ? targetItem.content
        : targetItem.type === 'meeting-log'
          ? `${targetItem.summary}\n${targetItem.todo}`
          : '';
  for (const linkTitle of extractWikiLinks(targetText)) {
    const matched = titleToItem.get(linkTitle.toLowerCase());
    if (matched && matched.id !== targetItem.id) {
      outgoingLinks.push({ item: matched, reason: `[[${linkTitle}]]` });
    }
  }

  // Scan all other items for backlinks, shared tags, shared authors
  for (const other of workspace.items) {
    if (other.id === targetItem.id) continue;

    // Wiki-link backlinks
    const otherText =
      other.type === 'paper-review'
        ? other.summary
        : other.type === 'guides'
          ? other.content
          : other.type === 'meeting-log'
            ? `${other.summary}\n${other.todo}`
            : '';
    const otherLinks = extractWikiLinks(otherText);
    if (
      targetTitleLower &&
      otherLinks.some((l) => l.toLowerCase() === targetTitleLower)
    ) {
      directBacklinks.push({ item: other, reason: 'Mentioned via [[wiki-link]]' });
    }

    // Shared tags
    if (targetTags.size > 0) {
      const otherTags = getItemTags(other);
      const overlap = otherTags.filter((t) => targetTags.has(t));
      if (overlap.length > 0) {
        sharedTagItems.push({ item: other, sharedTags: overlap });
      }
    }

    // Shared authors
    if (targetAuthors.size > 0 && other.type === 'paper-review' && other.author) {
      const otherAuthors = parseAuthors(other.author);
      const overlap = otherAuthors.filter((a) => targetAuthors.has(a.toLowerCase()));
      if (overlap.length > 0) {
        sharedAuthorItems.push({ item: other, sharedAuthors: overlap });
      }
    }
  }

  // Custom links involving this item
  for (const link of workspace.customLinks ?? []) {
    if (link.source === targetNodeId && link.target.startsWith('item:')) {
      const other = itemById.get(link.target.slice(5));
      if (other) {
        outgoingLinks.push({
          item: other,
          reason: link.label ? `Linked: ${link.label}` : 'Custom mind-map link',
        });
      }
    } else if (link.target === targetNodeId && link.source.startsWith('item:')) {
      const other = itemById.get(link.source.slice(5));
      if (other) {
        directBacklinks.push({
          item: other,
          reason: link.label ? `Linked: ${link.label}` : 'Custom mind-map link',
        });
      }
    }
  }

  return {
    directBacklinks,
    outgoingLinks,
    sharedTagItems: sharedTagItems.sort((a, b) => b.sharedTags.length - a.sharedTags.length),
    sharedAuthorItems,
  };
}
