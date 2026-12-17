import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  GitBranch,
  Link2,
  Maximize2,
  Network,
  Pause,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Unlink,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CustomConceptNode,
  FolderColorId,
  ThesisItem,
  WorkspaceData,
} from '../../types';
import { FOLDER_COLOR_LIST } from '../../constants';
import {
  buildKnowledgeGraph,
  DEFAULT_GRAPH_OPTIONS,
  GraphBuildOptions,
  GraphEdge,
  GraphNode,
} from '../../graphUtils';
import { parseTagsInput } from '../../utils';

interface GraphViewProps {
  workspace: WorkspaceData;
  initialFocusNodeId?: string | null;
  onNavigateToItem: (item: ThesisItem) => void;
  onSelectFolder: (folderId: string) => void;
  onAddConcept: (data: {
    label: string;
    note: string;
    color: FolderColorId;
    tags: string[];
  }) => CustomConceptNode;
  onDeleteConcept: (conceptId: string) => void;
  onAddCustomLink: (source: string, target: string, label: string) => void;
  onDeleteCustomLink: (linkId: string) => void;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pinned?: boolean;
}

type LayoutMode = 'force' | 'mindmap';
type LocalDepth = 'all' | '1' | '2';

export const GraphView: React.FC<GraphViewProps> = ({
  workspace,
  initialFocusNodeId,
  onNavigateToItem,
  onSelectFolder,
  onAddConcept,
  onDeleteConcept,
  onAddCustomLink,
  onDeleteCustomLink,
}) => {
  const [options, setOptions] = useState<GraphBuildOptions>(DEFAULT_GRAPH_OPTIONS);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('force');
  const [localDepth, setLocalDepth] = useState<LocalDepth>(initialFocusNodeId ? '1' : 'all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialFocusNodeId ?? null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showEdgeLabels, setShowEdgeLabels] = useState(false);
  const [physicsRunning, setPhysicsRunning] = useState(true);
  const [repulsion, setRepulsion] = useState(260);
  const [linkDistance, setLinkDistance] = useState(95);

  // Add Concept modal
  const [conceptModalOpen, setConceptModalOpen] = useState(false);
  const [conceptLabel, setConceptLabel] = useState('');
  const [conceptNote, setConceptNote] = useState('');
  const [conceptTags, setConceptTags] = useState('');
  const [conceptColor, setConceptColor] = useState<FolderColorId>('amber');

  // Add Link form inside inspector
  const [linkTargetQuery, setLinkTargetQuery] = useState('');
  const [linkRelation, setLinkRelation] = useState('');
  const [selectedLinkTarget, setSelectedLinkTarget] = useState('');

  useEffect(() => {
    if (initialFocusNodeId) {
      setSelectedNodeId(initialFocusNodeId);
      setLocalDepth('1');
    }
  }, [initialFocusNodeId]);

  const rawGraph = useMemo(() => buildKnowledgeGraph(workspace, options), [workspace, options]);

  // Apply local depth filter if enabled and a node is selected
  const { nodes: visibleGraphNodes, edges: visibleGraphEdges } = useMemo(() => {
    if (localDepth === 'all' || !selectedNodeId) {
      return rawGraph;
    }
    const exists = rawGraph.nodes.some((n) => n.id === selectedNodeId);
    if (!exists) return rawGraph;

    const maxHops = localDepth === '1' ? 1 : 2;
    const adj = new Map<string, Set<string>>();
    for (const e of rawGraph.edges) {
      if (!adj.has(e.source)) adj.set(e.source, new Set());
      if (!adj.has(e.target)) adj.set(e.target, new Set());
      adj.get(e.source)!.add(e.target);
      adj.get(e.target)!.add(e.source);
    }

    const visited = new Set<string>([selectedNodeId]);
    let frontier = new Set<string>([selectedNodeId]);
    for (let hop = 0; hop < maxHops; hop++) {
      const next = new Set<string>();
      for (const nid of frontier) {
        const neighbors = adj.get(nid);
        if (!neighbors) continue;
        for (const nb of neighbors) {
          if (!visited.has(nb)) {
            visited.add(nb);
            next.add(nb);
          }
        }
      }
      frontier = next;
    }

    return {
      nodes: rawGraph.nodes.filter((n) => visited.has(n.id)),
      edges: rawGraph.edges.filter((e) => visited.has(e.source) && visited.has(e.target)),
    };
  }, [rawGraph, localDepth, selectedNodeId]);

  // Canvas & simulation refs
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simNodesRef = useRef<SimNode[]>([]);
  const simNodeMapRef = useRef<Map<string, SimNode>>(new Map());
  const cameraRef = useRef<{ x: number; y: number; scale: number }>({ x: 0, y: 0, scale: 1 });
  const dragRef = useRef<{
    type: 'none' | 'pan' | 'node';
    nodeId?: string;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
    moved: boolean;
  }>({ type: 'none', startX: 0, startY: 0, camStartX: 0, camStartY: 0, moved: false });

  // Sync simulation nodes when graph changes (preserving existing coordinates!)
  useEffect(() => {
    const prevMap = simNodeMapRef.current;
    const nextNodes: SimNode[] = visibleGraphNodes.map((n, idx) => {
      const existing = prevMap.get(n.id);
      if (existing) {
        return {
          ...n,
          x: existing.x,
          y: existing.y,
          vx: existing.vx,
          vy: existing.vy,
          pinned: existing.pinned,
        };
      }
      const angle = (idx / Math.max(1, visibleGraphNodes.length)) * Math.PI * 2;
      const radius = 120 + (idx % 5) * 42;
      return {
        ...n,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
      };
    });

    simNodesRef.current = nextNodes;
    simNodeMapRef.current = new Map(nextNodes.map((n) => [n.id, n]));
  }, [visibleGraphNodes]);

  // Apply radial Mind Map layout when switching to mindmap mode or changing focus root
  const applyRadialMindMap = useCallback(
    (rootId: string | null) => {
      const nodes = simNodesRef.current;
      if (nodes.length === 0) return;

      const root =
        (rootId ? simNodeMapRef.current.get(rootId) : null) ||
        [...nodes].sort((a, b) => b.degree - a.degree)[0];
      if (!root) return;

      const adj = new Map<string, Set<string>>();
      for (const e of visibleGraphEdges) {
        if (!adj.has(e.source)) adj.set(e.source, new Set());
        if (!adj.has(e.target)) adj.set(e.target, new Set());
        adj.get(e.source)!.add(e.target);
        adj.get(e.target)!.add(e.source);
      }

      const depthMap = new Map<string, number>();
      depthMap.set(root.id, 0);
      const queue: string[] = [root.id];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        const d = depthMap.get(cur)!;
        const nbs = adj.get(cur);
        if (!nbs) continue;
        for (const nb of nbs) {
          if (!depthMap.has(nb)) {
            depthMap.set(nb, d + 1);
            queue.push(nb);
          }
        }
      }

      const rings = new Map<number, SimNode[]>();
      for (const n of nodes) {
        const d = depthMap.get(n.id) ?? 3;
        if (!rings.has(d)) rings.set(d, []);
        rings.get(d)!.push(n);
      }

      root.x = 0;
      root.y = 0;
      root.vx = 0;
      root.vy = 0;

      for (const [ringIdx, ringNodes] of rings.entries()) {
        if (ringIdx === 0) continue;
        const radius = ringIdx === 1 ? 165 : ringIdx === 2 ? 320 : 460;
        const sorted = [...ringNodes].sort((a, b) => a.kind.localeCompare(b.kind));
        sorted.forEach((n, i) => {
          const angle = (i / Math.max(1, sorted.length)) * Math.PI * 2 - Math.PI / 2;
          n.x = Math.cos(angle) * radius;
          n.y = Math.sin(angle) * radius;
          n.vx = 0;
          n.vy = 0;
        });
      }

      cameraRef.current = { x: 0, y: 0, scale: 0.9 };
    },
    [visibleGraphEdges]
  );

  useEffect(() => {
    if (layoutMode === 'mindmap') {
      applyRadialMindMap(selectedNodeId);
    }
  }, [layoutMode, selectedNodeId, applyRadialMindMap]);

  // Adjacency for hover spotlight
  const neighborLookup = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const e of visibleGraphEdges) {
      if (!map.has(e.source)) map.set(e.source, new Set());
      if (!map.has(e.target)) map.set(e.target, new Set());
      map.get(e.source)!.add(e.target);
      map.get(e.target)!.add(e.source);
    }
    return map;
  }, [visibleGraphEdges]);

  const getNodeRadius = (node: GraphNode): number => {
    const base =
      node.kind === 'tag'
        ? 7
        : node.kind === 'author'
          ? 7.5
          : node.kind === 'concept'
            ? 9.5
            : 8;
    return Math.min(20, base + Math.sqrt(node.degree) * 2.4);
  };

  // Main animation & physics loop
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const width = Math.max(300, Math.floor(rect.width));
      const height = Math.max(300, Math.floor(rect.height));

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const nodes = simNodesRef.current;
      const nodeMap = simNodeMapRef.current;

      // Run force simulation in 'force' mode
      if (layoutMode === 'force' && physicsRunning && nodes.length > 0) {
        const repulsionStrength = repulsion * 18;
        const springK = 0.018;
        const centerGravity = 0.012;
        const damping = 0.84;

        // Pairwise repulsion (capped for smooth performance)
        const nLen = nodes.length;
        for (let i = 0; i < nLen; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nLen; j++) {
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy + 25;
            if (distSq > 260000) continue;
            const dist = Math.sqrt(distSq);
            const force = repulsionStrength / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (!a.pinned) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (!b.pinned) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }

        // Spring attraction along edges
        for (const edge of visibleGraphEdges) {
          const s = nodeMap.get(edge.source);
          const t = nodeMap.get(edge.target);
          if (!s || !t) continue;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const targetLen = edge.kind === 'custom' || edge.kind === 'wikilink' ? linkDistance * 1.1 : linkDistance;
          const diff = dist - targetLen;
          const fx = (dx / dist) * diff * springK;
          const fy = (dy / dist) * diff * springK;
          if (!s.pinned) {
            s.vx += fx;
            s.vy += fy;
          }
          if (!t.pinned) {
            t.vx -= fx;
            t.vy -= fy;
          }
        }

        // Center gravity + integrate
        for (const n of nodes) {
          if (n.pinned) {
            n.vx = 0;
            n.vy = 0;
            continue;
          }
          n.vx -= n.x * centerGravity;
          n.vy -= n.y * centerGravity;
          n.vx *= damping;
          n.vy *= damping;
          // Clamp max velocity
          const speed = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
          if (speed > 18) {
            n.vx = (n.vx / speed) * 18;
            n.vy = (n.vy / speed) * 18;
          }
          n.x += n.vx;
          n.y += n.vy;
        }
      }

      // Draw frame
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);

        // Background
        ctx.fillStyle = '#FCFBF8';
        ctx.fillRect(0, 0, width, height);

        // Subtle dot grid
        const cam = cameraRef.current;
        const gridSpacing = 32 * cam.scale;
        if (gridSpacing >= 12) {
          ctx.fillStyle = '#EAE7DF';
          const offsetX = ((width / 2 + cam.x * cam.scale) % gridSpacing + gridSpacing) % gridSpacing;
          const offsetY = ((height / 2 + cam.y * cam.scale) % gridSpacing + gridSpacing) % gridSpacing;
          for (let gx = offsetX; gx < width; gx += gridSpacing) {
            for (let gy = offsetY; gy < height; gy += gridSpacing) {
              ctx.fillRect(gx, gy, 1.2, 1.2);
            }
          }
        }

        // Camera transform
        ctx.translate(width / 2 + cam.x * cam.scale, height / 2 + cam.y * cam.scale);
        ctx.scale(cam.scale, cam.scale);

        const activeFocusId = hoveredNodeId || selectedNodeId;
        const activeNeighbors = activeFocusId ? neighborLookup.get(activeFocusId) : null;
        const q = searchTerm.trim().toLowerCase();

        // Draw edges
        for (const edge of visibleGraphEdges) {
          const s = nodeMap.get(edge.source);
          const t = nodeMap.get(edge.target);
          if (!s || !t) continue;

          const isConnectedToFocus =
            !activeFocusId ||
            edge.source === activeFocusId ||
            edge.target === activeFocusId;

          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(t.x, t.y);

          if (edge.kind === 'custom') {
            ctx.strokeStyle = isConnectedToFocus ? '#B47B2B' : 'rgba(180,123,43,0.14)';
            ctx.lineWidth = isConnectedToFocus ? 2 : 1;
          } else if (edge.kind === 'wikilink') {
            ctx.strokeStyle = isConnectedToFocus ? '#39526A' : 'rgba(57,82,106,0.14)';
            ctx.lineWidth = isConnectedToFocus ? 1.8 : 1;
          } else if (edge.kind === 'author') {
            ctx.strokeStyle = isConnectedToFocus ? 'rgba(119,89,130,0.55)' : 'rgba(119,89,130,0.09)';
            ctx.lineWidth = isConnectedToFocus ? 1.3 : 0.8;
          } else {
            ctx.strokeStyle = isConnectedToFocus ? 'rgba(85,122,99,0.52)' : 'rgba(120,113,108,0.10)';
            ctx.lineWidth = isConnectedToFocus ? 1.3 : 0.8;
          }
          ctx.stroke();

          // Optional edge label
          if (
            edge.label &&
            (showEdgeLabels || (activeFocusId && isConnectedToFocus && (edge.kind === 'custom' || edge.kind === 'wikilink'))) &&
            cam.scale > 0.55
          ) {
            const mx = (s.x + t.x) / 2;
            const my = (s.y + t.y) / 2;
            ctx.font = '500 9.5px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const textW = ctx.measureText(edge.label).width + 8;
            ctx.fillStyle = 'rgba(252,251,248,0.92)';
            ctx.fillRect(mx - textW / 2, my - 7, textW, 14);
            ctx.fillStyle = '#6E6D68';
            ctx.fillText(edge.label, mx, my);
          }
        }

        // Draw nodes
        for (const node of nodes) {
          const r = getNodeRadius(node);
          const isSelected = node.id === selectedNodeId;
          const isHovered = node.id === hoveredNodeId;
          const isMatch = q ? node.label.toLowerCase().includes(q) : false;
          const isDimmed =
            (activeFocusId &&
              node.id !== activeFocusId &&
              !(activeNeighbors && activeNeighbors.has(node.id))) ||
            (q && !isMatch);

          ctx.save();
          if (isDimmed) ctx.globalAlpha = 0.2;

          // Outer halo for selected / hovered / search match / concepts
          if (isSelected || isHovered || isMatch) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, r + 5, 0, Math.PI * 2);
            ctx.fillStyle = isMatch ? 'rgba(180,123,43,0.22)' : 'rgba(26,26,24,0.10)';
            ctx.fill();
          }

          // Node shape
          ctx.beginPath();
          if (node.kind === 'tag') {
            // Diamond shape for tags
            ctx.moveTo(node.x, node.y - r * 1.15);
            ctx.lineTo(node.x + r * 1.15, node.y);
            ctx.lineTo(node.x, node.y + r * 1.15);
            ctx.lineTo(node.x - r * 1.15, node.y);
            ctx.closePath();
          } else if (node.kind === 'concept') {
            // Rounded square for custom mind-map concepts
            const s = r * 1.05;
            ctx.roundRect(node.x - s, node.y - s, s * 2, s * 2, 4);
          } else {
            ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
          }

          ctx.fillStyle = node.color;
          ctx.fill();
          ctx.lineWidth = isSelected ? 2.5 : 1.5;
          ctx.strokeStyle = isSelected ? '#1A1A18' : '#FFFFFF';
          ctx.stroke();

          // Node label
          const shouldDrawLabel =
            showLabels &&
            (cam.scale > 0.65 || isSelected || isHovered || isMatch || node.degree >= 3);

          if (shouldDrawLabel) {
            const label =
              node.label.length > 32 ? node.label.slice(0, 31) + '…' : node.label;
            ctx.font =
              isSelected || isHovered
                ? '600 11.5px Inter, sans-serif'
                : '400 10.5px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            const ly = node.y + r + 5;
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(252,251,248,0.82)';
            ctx.fillRect(node.x - tw / 2 - 3, ly - 1, tw + 6, 14);
            ctx.fillStyle = isSelected || isHovered ? '#1A1A18' : '#4A4945';
            ctx.fillText(label, node.x, ly);
          }

          ctx.restore();
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    visibleGraphEdges,
    layoutMode,
    physicsRunning,
    repulsion,
    linkDistance,
    hoveredNodeId,
    selectedNodeId,
    neighborLookup,
    searchTerm,
    showLabels,
    showEdgeLabels,
  ]);

  // Coordinate helpers
  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - rect.width / 2) / cam.scale - cam.x,
      y: (sy - rect.height / 2) / cam.scale - cam.y,
    };
  };

  const hitTestNode = (worldX: number, worldY: number): SimNode | null => {
    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const r = getNodeRadius(n) + 5;
      const dx = worldX - n.x;
      const dy = worldY - n.y;
      if (dx * dx + dy * dy <= r * r) return n;
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestNode(world.x, world.y);
    if (hit) {
      dragRef.current = {
        type: 'node',
        nodeId: hit.id,
        startX: e.clientX,
        startY: e.clientY,
        camStartX: cameraRef.current.x,
        camStartY: cameraRef.current.y,
        moved: false,
      };
      hit.pinned = true;
    } else {
      dragRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        camStartX: cameraRef.current.x,
        camStartY: cameraRef.current.y,
        moved: false,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag.type === 'node' && drag.nodeId) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist > 3) drag.moved = true;
      const world = screenToWorld(e.clientX, e.clientY);
      const node = simNodeMapRef.current.get(drag.nodeId);
      if (node) {
        node.x = world.x;
        node.y = world.y;
        node.vx = 0;
        node.vy = 0;
      }
      return;
    }

    if (drag.type === 'pan') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      cameraRef.current.x = drag.camStartX + dx / cameraRef.current.scale;
      cameraRef.current.y = drag.camStartY + dy / cameraRef.current.scale;
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestNode(world.x, world.y);
    setHoveredNodeId(hit ? hit.id : null);
  };

  const handleMouseUp = () => {
    const drag = dragRef.current;
    if (drag.type === 'node' && drag.nodeId && !drag.moved) {
      setSelectedNodeId(drag.nodeId);
    } else if (drag.type === 'pan' && !drag.moved) {
      setSelectedNodeId(null);
      if (localDepth !== 'all') setLocalDepth('all');
    }
    dragRef.current.type = 'none';
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    cameraRef.current.scale = Math.min(3.5, Math.max(0.25, cameraRef.current.scale * factor));
  };

  const fitView = () => {
    const nodes = simNodesRef.current;
    if (nodes.length === 0) {
      cameraRef.current = { x: 0, y: 0, scale: 1 };
      return;
    }
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(120, maxX - minX + 120);
    const spanY = Math.max(120, maxY - minY + 120);
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 800;
    const h = rect?.height ?? 600;
    const scale = Math.min(1.4, Math.max(0.3, Math.min(w / spanX, h / spanY)));
    cameraRef.current = { x: -cx, y: -cy, scale };
  };

  const selectedNode = useMemo(
    () => rawGraph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [rawGraph.nodes, selectedNodeId]
  );

  const selectedNodeEdges = useMemo(() => {
    if (!selectedNodeId) return [];
    return rawGraph.edges.filter(
      (e) => e.source === selectedNodeId || e.target === selectedNodeId
    );
  }, [rawGraph.edges, selectedNodeId]);

  const rawNodeMap = useMemo(
    () => new Map(rawGraph.nodes.map((n) => [n.id, n])),
    [rawGraph.nodes]
  );

  const linkableTargets = useMemo(() => {
    const q = linkTargetQuery.trim().toLowerCase();
    return rawGraph.nodes
      .filter((n) => n.id !== selectedNodeId)
      .filter((n) => !q || n.label.toLowerCase().includes(q))
      .slice(0, 15);
  }, [rawGraph.nodes, selectedNodeId, linkTargetQuery]);

  const handleCreateConcept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!conceptLabel.trim()) return;
    const created = onAddConcept({
      label: conceptLabel.trim(),
      note: conceptNote.trim(),
      color: conceptColor,
      tags: parseTagsInput(conceptTags),
    });
    setConceptLabel('');
    setConceptNote('');
    setConceptTags('');
    setConceptModalOpen(false);
    setSelectedNodeId(`concept:${created.id}`);
  };

  const handleCreateCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNodeId || !selectedLinkTarget) return;
    onAddCustomLink(selectedNodeId, selectedLinkTarget, linkRelation.trim());
    setSelectedLinkTarget('');
    setLinkTargetQuery('');
    setLinkRelation('');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-88px)] min-h-[560px] gap-4">
      {/* Header & Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#8A8882]">
            Obsidian-Style Network & Mind Map
          </p>
          <h1 className="font-serif text-2xl font-medium text-[#1A1A18]">
            Knowledge Graph
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Layout Mode Switcher */}
          <div className="inline-flex items-center rounded-lg bg-[#EFECE6] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayoutMode('force')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                layoutMode === 'force'
                  ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                  : 'text-[#6E6D68] hover:text-[#1A1A18]'
              }`}
            >
              <Network size={12} />
              <span>Force Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('mindmap')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                layoutMode === 'mindmap'
                  ? 'bg-white text-[#1A1A18] font-medium shadow-sm'
                  : 'text-[#6E6D68] hover:text-[#1A1A18]'
              }`}
            >
              <GitBranch size={12} />
              <span>Mind Map</span>
            </button>
          </div>

          {/* Search inside graph */}
          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9A9890]"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Spotlight node, #tag, author..."
              className="w-48 pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-[#E5E3DC] text-xs text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:border-[#1A1A18]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              showFilters
                ? 'bg-[#1A1A18] text-white border-[#1A1A18]'
                : 'bg-white text-[#4A4945] border-[#E5E3DC] hover:border-[#CFCBC2]'
            }`}
          >
            <SlidersHorizontal size={12} />
            <span>Filters</span>
          </button>

          <button
            type="button"
            onClick={() => setConceptModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F] transition-colors"
          >
            <Plus size={13} />
            <span>Add Topic</span>
          </button>
        </div>
      </div>

      {/* Main Graph Canvas + Side Drawers */}
      <div className="flex-1 flex gap-4 min-h-0 relative">
        {/* Left Filters Panel */}
        {showFilters && (
          <div className="w-64 shrink-0 rounded-2xl border border-[#E7E5DF] bg-white p-4 overflow-y-auto space-y-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1A1A18]">Graph Filters</span>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="p-1 rounded hover:bg-[#F3F2EE] text-[#8A8882]"
              >
                <X size={13} />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[#8A8882] font-medium">
                Node Types
              </div>
              {(
                [
                  ['includePapers', 'Paper Reviews'],
                  ['includeGuides', 'Guides'],
                  ['includeMeetings', 'Meeting Logs'],
                  ['includeTags', '#Tags (Topic Clusters)'],
                  ['includeAuthors', 'Authors'],
                  ['includeConcepts', 'Mind-Map Topics'],
                  ['includeFolders', 'Folders'],
                  ['includeDeadlines', 'Deadlines'],
                  ['includeTodos', 'TODOs'],
                  ['showOrphans', 'Show Unconnected Nodes'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between text-xs text-[#4A4945] cursor-pointer py-0.5"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={options[key]}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="rounded accent-[#1A1A18]"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#ECEAE4]">
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-[#8A8882] font-medium">
                Display
              </div>
              <label className="flex items-center justify-between text-xs text-[#4A4945] cursor-pointer">
                <span>Node Labels</span>
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                  className="rounded accent-[#1A1A18]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#4A4945] cursor-pointer">
                <span>Edge Labels</span>
                <input
                  type="checkbox"
                  checked={showEdgeLabels}
                  onChange={(e) => setShowEdgeLabels(e.target.checked)}
                  className="rounded accent-[#1A1A18]"
                />
              </label>
            </div>

            {layoutMode === 'force' && (
              <div className="space-y-3 pt-3 border-t border-[#ECEAE4]">
                <div className="text-[10.5px] uppercase tracking-[0.06em] text-[#8A8882] font-medium">
                  Forces
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#6E6D68] mb-1">
                    <span>Repulsion</span>
                    <span>{repulsion}</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={600}
                    value={repulsion}
                    onChange={(e) => setRepulsion(Number(e.target.value))}
                    className="w-full accent-[#1A1A18]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-[#6E6D68] mb-1">
                    <span>Link Distance</span>
                    <span>{linkDistance}</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={220}
                    value={linkDistance}
                    onChange={(e) => setLinkDistance(Number(e.target.value))}
                    className="w-full accent-[#1A1A18]"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Interactive Canvas Container */}
        <div
          ref={containerRef}
          className="flex-1 min-w-0 rounded-2xl border border-[#E7E5DF] bg-[#FCFBF8] relative overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              dragRef.current.type = 'none';
              setHoveredNodeId(null);
            }}
            onWheel={handleWheel}
            className="w-full h-full block cursor-grab active:cursor-grabbing"
          />

          {/* Top-left Stats & Legend pill */}
          <div className="absolute top-3 left-3 flex items-center gap-3 px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-sm border border-[#E7E5DF] text-[11px] text-[#6E6D68] pointer-events-none">
            <span className="font-medium text-[#1A1A18] tabular-nums">
              {visibleGraphNodes.length} nodes · {visibleGraphEdges.length} links
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <span className="w-2 h-2 rotate-45 bg-[#557A63] inline-block" /> Tag
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#775982] inline-block" /> Author
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-[2px] bg-[#B47B2B] inline-block" /> Topic
            </span>
          </div>

          {/* Bottom-left Canvas Controls */}
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 p-1 rounded-xl bg-white/95 backdrop-blur-sm border border-[#E7E5DF] shadow-sm">
            <button
              type="button"
              onClick={() => {
                cameraRef.current.scale = Math.min(3.5, cameraRef.current.scale * 1.2);
              }}
              className="p-1.5 rounded-lg text-[#5C5B56] hover:bg-[#F3F2EE] hover:text-[#1A1A18]"
              title="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                cameraRef.current.scale = Math.max(0.25, cameraRef.current.scale * 0.82);
              }}
              className="p-1.5 rounded-lg text-[#5C5B56] hover:bg-[#F3F2EE] hover:text-[#1A1A18]"
              title="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              onClick={fitView}
              className="p-1.5 rounded-lg text-[#5C5B56] hover:bg-[#F3F2EE] hover:text-[#1A1A18]"
              title="Fit graph to view"
            >
              <Maximize2 size={14} />
            </button>
            {layoutMode === 'force' && (
              <button
                type="button"
                onClick={() => setPhysicsRunning((v) => !v)}
                className="p-1.5 rounded-lg text-[#5C5B56] hover:bg-[#F3F2EE] hover:text-[#1A1A18]"
                title={physicsRunning ? 'Pause physics' : 'Resume physics'}
              >
                {physicsRunning ? <Pause size={14} /> : <Play size={14} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                for (const n of simNodesRef.current) n.pinned = false;
                if (layoutMode === 'mindmap') applyRadialMindMap(selectedNodeId);
              }}
              className="px-2 py-1 rounded-lg text-[11px] text-[#5C5B56] hover:bg-[#F3F2EE] hover:text-[#1A1A18]"
              title="Unpin all dragged nodes"
            >
              Reset
            </button>
          </div>

          {/* Local Graph Depth switcher when a node is selected */}
          {selectedNode && (
            <div className="absolute top-3 right-3 inline-flex items-center rounded-xl bg-white/95 backdrop-blur-sm border border-[#E7E5DF] p-0.5 text-[11px] shadow-sm">
              {(
                [
                  ['all', 'Full Graph'],
                  ['1', '1-Hop Local'],
                  ['2', '2-Hop Local'],
                ] as const
              ).map(([d, label]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setLocalDepth(d)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    localDepth === d
                      ? 'bg-[#1A1A18] text-white font-medium'
                      : 'text-[#6E6D68] hover:text-[#1A1A18]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Inspector Drawer */}
        {selectedNode && (
          <div className="w-80 shrink-0 rounded-2xl border border-[#E7E5DF] bg-white p-4 overflow-y-auto space-y-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span
                  className="inline-block text-[10px] font-medium uppercase tracking-[0.06em] px-2 py-0.5 rounded-full mb-1.5"
                  style={{
                    backgroundColor: selectedNode.softBg,
                    color: selectedNode.color,
                  }}
                >
                  {selectedNode.sublabel || selectedNode.kind}
                </span>
                <h2 className="font-serif text-lg font-medium text-[#1A1A18] leading-snug break-words">
                  {selectedNode.label}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId(null);
                  setLocalDepth('all');
                }}
                className="p-1 rounded-md text-[#8A8882] hover:text-[#1A1A18] hover:bg-[#F3F2EE]"
              >
                <X size={14} />
              </button>
            </div>

            {/* Quick actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {selectedNode.itemId && (
                <button
                  type="button"
                  onClick={() => {
                    const item = workspace.items.find((i) => i.id === selectedNode.itemId);
                    if (item) onNavigateToItem(item);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F]"
                >
                  <span>Open Note</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
              {selectedNode.kind === 'folder' && selectedNode.folderId && (
                <button
                  type="button"
                  onClick={() => onSelectFolder(selectedNode.folderId!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F]"
                >
                  <span>Open Folder</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLayoutMode('mindmap');
                  applyRadialMindMap(selectedNode.id);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] text-xs font-medium text-[#4A4945] hover:text-[#1A1A18]"
              >
                <Compass size={12} />
                <span>Mind Map Root</span>
              </button>
              {selectedNode.conceptId && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteConcept(selectedNode.conceptId!);
                    setSelectedNodeId(null);
                  }}
                  className="p-1.5 rounded-lg border border-[#EED5CD] text-[#B54635] hover:bg-[#FDF1EE]"
                  title="Delete custom topic"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            {/* Link to another node */}
            <form
              onSubmit={handleCreateCustomLink}
              className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3 space-y-2"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5C5B56]">
                <Link2 size={11} />
                <span>Link to another node</span>
              </div>
              <input
                type="text"
                value={linkTargetQuery}
                onChange={(e) => setLinkTargetQuery(e.target.value)}
                placeholder="Filter nodes..."
                className="w-full rounded-lg border border-[#E2E0D9] bg-white px-2.5 py-1.5 text-xs text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
              />
              <select
                value={selectedLinkTarget}
                onChange={(e) => setSelectedLinkTarget(e.target.value)}
                required
                className="w-full rounded-lg border border-[#E2E0D9] bg-white px-2.5 py-1.5 text-xs text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
              >
                <option value="">Select target node...</option>
                {linkableTargets.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} ({n.sublabel || n.kind})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={linkRelation}
                onChange={(e) => setLinkRelation(e.target.value)}
                placeholder="Relationship label (e.g., builds on)"
                className="w-full rounded-lg border border-[#E2E0D9] bg-white px-2.5 py-1.5 text-xs text-[#1A1A18] focus:outline-none focus:border-[#1A1A18]"
              />
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg bg-[#1A1A18] text-white text-xs font-medium hover:bg-[#33332F] transition-colors"
              >
                Create Mind-Map Link
              </button>
            </form>

            {/* Connected Neighbors */}
            <div className="space-y-2">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#8A8882]">
                Connected ({selectedNodeEdges.length})
              </div>
              {selectedNodeEdges.length === 0 ? (
                <p className="text-xs text-[#8A8882]">No connections yet.</p>
              ) : (
                <div className="space-y-1">
                  {selectedNodeEdges.map((edge: GraphEdge) => {
                    const otherId = edge.source === selectedNode.id ? edge.target : edge.source;
                    const other = rawNodeMap.get(otherId);
                    if (!other) return null;
                    return (
                      <div
                        key={edge.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF9F6] group"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedNodeId(other.id)}
                          className="min-w-0 flex-1 text-left flex items-center gap-2"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: other.color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#1A1A18] truncate">
                              {other.label}
                            </div>
                            <div className="text-[10px] text-[#8A8882] truncate">
                              {edge.label || edge.kind}
                            </div>
                          </div>
                        </button>
                        {edge.customLinkId && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomLink(edge.customLinkId!)}
                            title="Remove custom link"
                            className="p-1 rounded text-[#A3A19A] hover:text-[#B54635] opacity-0 group-hover:opacity-100"
                          >
                            <Unlink size={11} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add Mind-Map Concept Modal */}
      {conceptModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] p-4"
          onClick={() => setConceptModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E7E5DF] shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-medium text-[#1A1A18]">
                Add Mind-Map Topic Node
              </h3>
              <button
                type="button"
                onClick={() => setConceptModalOpen(false)}
                className="p-1 rounded-md text-[#8A8882] hover:bg-[#F3F2EE]"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleCreateConcept} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E6D68] mb-1">
                  Topic Name
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={conceptLabel}
                  onChange={(e) => setConceptLabel(e.target.value)}
                  placeholder="e.g., Research Question 2, Efficient Attention"
                  className="w-full rounded-lg border border-[#E2E0D9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E6D68] mb-1">
                  Short Note (optional)
                </label>
                <input
                  type="text"
                  value={conceptNote}
                  onChange={(e) => setConceptNote(e.target.value)}
                  placeholder="e.g., Central theme for Chapter 3"
                  className="w-full rounded-lg border border-[#E2E0D9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E6D68] mb-1">
                  Link automatically to #tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={conceptTags}
                  onChange={(e) => setConceptTags(e.target.value)}
                  placeholder="e.g., transformers, evaluation"
                  className="w-full rounded-lg border border-[#E2E0D9] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E6D68] mb-1.5">Color</label>
                <div className="flex flex-wrap gap-1.5">
                  {FOLDER_COLOR_LIST.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setConceptColor(c.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs ${
                        conceptColor === c.id
                          ? 'border-[#1A1A18] bg-[#FAF9F6] font-medium text-[#1A1A18]'
                          : 'border-[#ECEAE4] text-[#6E6D68]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#ECEAE4]">
                <button
                  type="button"
                  onClick={() => setConceptModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs text-[#6E6D68] hover:bg-[#F3F2EE]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F]"
                >
                  Add Topic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
