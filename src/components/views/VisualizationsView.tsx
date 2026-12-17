import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  Hash,
  Network,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DeadlineItem,
  PaperReviewItem,
  ThesisItem,
  TodoItem,
  TodoPriority,
  WorkspaceData,
} from '../../types';
import { FOLDER_COLORS, FOLDER_TYPES, PRIORITY_META } from '../../constants';
import {
  authorNodeId,
  buildKnowledgeGraph,
  getItemDisplayTitle,
  getItemTags,
  itemNodeId,
  parseAuthors,
  tagNodeId,
} from '../../graphUtils';

interface VisualizationsViewProps {
  workspace: WorkspaceData;
  onOpenGraph: (focusNodeId?: string) => void;
  onNavigateToItem: (item: ThesisItem) => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const VisualizationsView: React.FC<VisualizationsViewProps> = ({
  workspace,
  onOpenGraph,
  onNavigateToItem,
}) => {
  const analytics = useMemo(() => {
    const papers = workspace.items.filter(
      (i): i is PaperReviewItem => i.type === 'paper-review'
    );
    const guides = workspace.items.filter((i) => i.type === 'guides');
    const meetings = workspace.items.filter((i) => i.type === 'meeting-log');
    const deadlines = workspace.items.filter(
      (i): i is DeadlineItem => i.type === 'deadlines'
    );
    const todos = workspace.items.filter((i): i is TodoItem => i.type === 'todos');

    // Total words written
    let totalWords = 0;
    for (const item of workspace.items) {
      if (item.type === 'paper-review') {
        totalWords += countWords(item.title) + countWords(item.summary);
      } else if (item.type === 'guides') {
        totalWords += countWords(item.title) + countWords(item.content);
      } else if (item.type === 'meeting-log') {
        totalWords +=
          countWords(item.title) + countWords(item.summary) + countWords(item.todo);
      }
    }

    // Tag counts & co-occurrence
    const tagCounts = new Map<string, number>();
    const coOccur = new Map<string, number>();

    for (const item of workspace.items) {
      const tags = getItemTags(item);
      for (const t of tags) {
        tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
      }
      for (let i = 0; i < tags.length; i++) {
        for (let j = i + 1; j < tags.length; j++) {
          const key = [tags[i], tags[j]].sort().join('||');
          coOccur.set(key, (coOccur.get(key) ?? 0) + 1);
        }
      }
    }

    const topTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);

    // Author counts
    const authorCounts = new Map<string, number>();
    for (const p of papers) {
      for (const a of parseAuthors(p.author)) {
        authorCounts.set(a, (authorCounts.get(a) ?? 0) + 1);
      }
    }
    const topAuthors = Array.from(authorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    // Full graph health stats
    const fullGraph = buildKnowledgeGraph(workspace, {
      includePapers: true,
      includeGuides: true,
      includeMeetings: true,
      includeDeadlines: true,
      includeTodos: true,
      includeTags: true,
      includeAuthors: true,
      includeFolders: false,
      includeConcepts: true,
      showOrphans: true,
    });

    const nodeDegreeMap = new Map(fullGraph.nodes.map((n) => [n.id, n.degree]));
    const orphanItems = workspace.items.filter(
      (it) => (nodeDegreeMap.get(itemNodeId(it.id)) ?? 0) === 0
    );
    const connectedItemsCount = workspace.items.length - orphanItems.length;
    const connectedPct =
      workspace.items.length > 0
        ? Math.round((connectedItemsCount / workspace.items.length) * 100)
        : 0;

    // Matrix tags (top 7 tags for co-occurrence heatmap)
    const matrixTags = topTags.slice(0, 7).map(([t]) => t);
    let maxCoOccur = 1;
    for (let i = 0; i < matrixTags.length; i++) {
      for (let j = i + 1; j < matrixTags.length; j++) {
        const key = [matrixTags[i], matrixTags[j]].sort().join('||');
        const val = coOccur.get(key) ?? 0;
        if (val > maxCoOccur) maxCoOccur = val;
      }
    }

    // Content breakdown for donut chart
    const breakdown = [
      {
        label: FOLDER_TYPES['paper-review'].shortLabel,
        count: papers.length,
        color: FOLDER_COLORS.slate.hex,
      },
      {
        label: FOLDER_TYPES.guides.shortLabel,
        count: guides.length,
        color: FOLDER_COLORS.plum.hex,
      },
      {
        label: FOLDER_TYPES['meeting-log'].shortLabel,
        count: meetings.length,
        color: FOLDER_COLORS.sage.hex,
      },
      {
        label: FOLDER_TYPES.deadlines.shortLabel,
        count: deadlines.length,
        color: FOLDER_COLORS.terracotta.hex,
      },
      {
        label: FOLDER_TYPES.todos.shortLabel,
        count: todos.length,
        color: FOLDER_COLORS.amber.hex,
      },
    ];

    // TODO priority breakdown
    const priorityCounts: Record<TodoPriority, number> = {
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const t of todos) {
      if (!t.completed) priorityCounts[t.priority] += 1;
    }

    const completedDeadlines = deadlines.filter((d) => d.completed).length;
    const completedTodos = todos.filter((t) => t.completed).length;

    return {
      totalItems: workspace.items.length,
      totalWords,
      totalEdges: fullGraph.edges.length,
      uniqueTags: tagCounts.size,
      uniqueAuthors: authorCounts.size,
      connectedPct,
      orphanItems,
      topTags,
      topAuthors,
      matrixTags,
      coOccur,
      maxCoOccur,
      breakdown,
      deadlinesCount: deadlines.length,
      completedDeadlines,
      todosCount: todos.length,
      completedTodos,
      priorityCounts,
    };
  }, [workspace]);

  // Donut SVG geometry
  const donutSegments = useMemo(() => {
    const total = Math.max(1, analytics.totalItems);
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return analytics.breakdown
      .filter((b) => b.count > 0)
      .map((b) => {
        const frac = b.count / total;
        const dash = frac * circumference;
        const seg = {
          ...b,
          dashArray: `${dash} ${circumference - dash}`,
          dashOffset: -offset,
        };
        offset += dash;
        return seg;
      });
  }, [analytics.breakdown, analytics.totalItems]);

  const maxTagCount = Math.max(1, analytics.topTags[0]?.[1] ?? 1);
  const maxAuthorCount = Math.max(1, analytics.topAuthors[0]?.[1] ?? 1);

  return (
    <div className="max-w-6xl space-y-7 pb-10">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#8A8882] mb-1">
            Vault Analytics & Insights
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.015em] text-[#1A1A18]">
            Visualizations
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenGraph()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
        >
          <Network size={13} />
          <span>Explore Knowledge Graph</span>
        </button>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A8882] mb-1.5">
            <span className="text-[11px] font-medium">Words Written</span>
            <FileText size={13} />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1A1A18] tabular-nums">
            {analytics.totalWords.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#8A8882] mt-0.5">
            across {analytics.totalItems} entries
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A8882] mb-1.5">
            <span className="text-[11px] font-medium">Graph Connections</span>
            <Network size={13} />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1A1A18] tabular-nums">
            {analytics.totalEdges}
          </div>
          <div className="text-[11px] text-[#8A8882] mt-0.5">
            tags, authors & links
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A8882] mb-1.5">
            <span className="text-[11px] font-medium">Connected Vault</span>
            <Sparkles size={13} />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1A1A18] tabular-nums">
            {analytics.connectedPct}%
          </div>
          <div className="text-[11px] text-[#8A8882] mt-0.5">
            {analytics.orphanItems.length} orphan notes
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A8882] mb-1.5">
            <span className="text-[11px] font-medium">Research Tags</span>
            <Hash size={13} />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1A1A18] tabular-nums">
            {analytics.uniqueTags}
          </div>
          <div className="text-[11px] text-[#8A8882] mt-0.5">topic clusters</div>
        </div>

        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-4">
          <div className="flex items-center justify-between text-[#8A8882] mb-1.5">
            <span className="text-[11px] font-medium">Unique Authors</span>
            <Users size={13} />
          </div>
          <div className="font-serif text-2xl font-medium text-[#1A1A18] tabular-nums">
            {analytics.uniqueAuthors}
          </div>
          <div className="text-[11px] text-[#8A8882] mt-0.5">cited in reviews</div>
        </div>
      </div>

      {/* Row 2: Top Tags + Top Authors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Research Tags */}
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1A1A18]">Topic Tag Distribution</h2>
              <p className="text-xs text-[#8A8882]">
                Click any tag to inspect its cluster in the Knowledge Graph
              </p>
            </div>
            <Hash size={15} className="text-[#557A63]" />
          </div>

          {analytics.topTags.length === 0 ? (
            <p className="text-xs text-[#8A8882] py-6 text-center">
              Add tags to Paper Reviews or TODOs (or inline #tags in Markdown) to see topic clusters.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topTags.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onOpenGraph(tagNodeId(tag))}
                  className="w-full group text-left space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#2C2B28] group-hover:text-[#3D5E4A] transition-colors">
                      #{tag}
                    </span>
                    <span className="text-[#8A8882] tabular-nums">
                      {count} {count === 1 ? 'note' : 'notes'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3F2EE] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#557A63] group-hover:bg-[#3D5E4A] transition-all"
                      style={{ width: `${Math.max(6, (count / maxTagCount) * 100)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Top Authors */}
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1A1A18]">Most Reviewed Authors</h2>
              <p className="text-xs text-[#8A8882]">
                Click an author to view their connected papers in the Graph
              </p>
            </div>
            <BookOpen size={15} className="text-[#775982]" />
          </div>

          {analytics.topAuthors.length === 0 ? (
            <p className="text-xs text-[#8A8882] py-6 text-center">
              Add author names to your Paper Reviews to build your author network.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topAuthors.map(([author, count]) => (
                <button
                  key={author}
                  type="button"
                  onClick={() => onOpenGraph(authorNodeId(author))}
                  className="w-full group text-left space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#2C2B28] group-hover:text-[#5D4367] truncate pr-3 transition-colors">
                      {author}
                    </span>
                    <span className="text-[#8A8882] tabular-nums shrink-0">
                      {count} {count === 1 ? 'paper' : 'papers'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3F2EE] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#775982] group-hover:bg-[#5D4367] transition-all"
                      style={{ width: `${Math.max(8, (count / maxAuthorCount) * 100)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Content Breakdown Donut + Tag Co-occurrence Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Breakdown */}
        <section className="lg:col-span-5 rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1A1A18]">Workspace Composition</h2>
            <p className="text-xs text-[#8A8882]">Distribution across your 5 folder types</p>
          </div>

          <div className="flex items-center gap-6 flex-wrap sm:flex-nowrap">
            <svg viewBox="0 0 140 140" className="w-36 h-36 shrink-0">
              <circle
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke="#F3F2EE"
                strokeWidth="16"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r="54"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 70 70)"
                />
              ))}
              <text
                x="70"
                y="67"
                textAnchor="middle"
                className="fill-[#1A1A18] font-serif text-xl font-medium"
              >
                {analytics.totalItems}
              </text>
              <text
                x="70"
                y="84"
                textAnchor="middle"
                className="fill-[#8A8882] text-[10px]"
              >
                total items
              </text>
            </svg>

            <div className="flex-1 space-y-2 min-w-[140px]">
              {analytics.breakdown.map((b) => (
                <div key={b.label} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-[#4A4945]">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: b.color }}
                    />
                    {b.label}
                  </span>
                  <span className="font-medium text-[#1A1A18] tabular-nums">{b.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Open TODO Priority Mini-Bars */}
          <div className="pt-4 border-t border-[#F0EEE8] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#7A7872]">
              <span>Open TODOs by Priority</span>
              <span>
                {analytics.completedTodos}/{analytics.todosCount} done ·{' '}
                {analytics.completedDeadlines}/{analytics.deadlinesCount} deadlines met
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['urgent', 'high', 'medium', 'low'] as const).map((p) => {
                const pm = PRIORITY_META[p];
                return (
                  <div
                    key={p}
                    className="rounded-lg px-2.5 py-2 text-center"
                    style={{ backgroundColor: pm.bg }}
                  >
                    <div
                      className="text-base font-serif font-medium tabular-nums"
                      style={{ color: pm.text }}
                    >
                      {analytics.priorityCounts[p]}
                    </div>
                    <div className="text-[10px]" style={{ color: pm.text }}>
                      {pm.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tag Co-occurrence Heatmap */}
        <section className="lg:col-span-7 rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1A1A18]">Topic Co-Occurrence Matrix</h2>
            <p className="text-xs text-[#8A8882]">
              Highlights which tags appear together on the same papers or tasks
            </p>
          </div>

          {analytics.matrixTags.length < 2 ? (
            <p className="text-xs text-[#8A8882] py-10 text-center">
              Add at least 2 tags across your notes to visualize topic co-occurrences.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr>
                    <th className="p-1.5 text-left text-[#8A8882] font-normal" />
                    {analytics.matrixTags.map((t) => (
                      <th
                        key={t}
                        className="p-1.5 text-center font-medium text-[#5C5B56] max-w-[78px] truncate"
                        title={`#${t}`}
                      >
                        #{t.length > 9 ? t.slice(0, 8) + '…' : t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {analytics.matrixTags.map((rowTag) => (
                    <tr key={rowTag}>
                      <td className="p-1.5 font-medium text-[#5C5B56] whitespace-nowrap">
                        #{rowTag.length > 13 ? rowTag.slice(0, 12) + '…' : rowTag}
                      </td>
                      {analytics.matrixTags.map((colTag) => {
                        if (rowTag === colTag) {
                          return (
                            <td key={colTag} className="p-1 text-center">
                              <div className="h-7 rounded-md bg-[#F5F4F0] text-[#BDBBB4] flex items-center justify-center">
                                —
                              </div>
                            </td>
                          );
                        }
                        const key = [rowTag, colTag].sort().join('||');
                        const val = analytics.coOccur.get(key) ?? 0;
                        const intensity = val > 0 ? 0.16 + (val / analytics.maxCoOccur) * 0.65 : 0;
                        return (
                          <td key={colTag} className="p-1 text-center">
                            <div
                              title={`#${rowTag} + #${colTag}: ${val} shared notes`}
                              className="h-7 rounded-md flex items-center justify-center tabular-nums font-medium"
                              style={{
                                backgroundColor:
                                  val > 0
                                    ? `rgba(85, 122, 99, ${intensity.toFixed(2)})`
                                    : '#FAF9F6',
                                color: val > 0 && intensity > 0.45 ? '#FFFFFF' : '#5C5B56',
                              }}
                            >
                              {val > 0 ? val : ''}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Orphan Notes (Obsidian-style vault hygiene) */}
      {analytics.orphanItems.length > 0 && (
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#1A1A18]">
                Unlinked / Orphan Notes ({analytics.orphanItems.length})
              </h2>
              <p className="text-xs text-[#8A8882]">
                Items with no tags, authors, or links yet — add tags or [[wiki-links]] to connect them
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {analytics.orphanItems.slice(0, 9).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateToItem(item)}
                className="text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] hover:bg-white hover:border-[#CFCBC2] transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#1A1A18] truncate">
                    {getItemDisplayTitle(item)}
                  </div>
                  <div className="text-[10.5px] text-[#8A8882] capitalize">
                    {item.type.replace('-', ' ')}
                  </div>
                </div>
                <ArrowUpRight
                  size={12}
                  className="text-[#BDBBB4] group-hover:text-[#1A1A18] shrink-0"
                />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
