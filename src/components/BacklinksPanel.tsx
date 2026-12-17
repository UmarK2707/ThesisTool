import React, { useMemo } from 'react';
import { ArrowUpRight, Hash, Link2, Network, Users } from 'lucide-react';
import { ThesisItem, WorkspaceData } from '../types';
import { getItemConnections, getItemDisplayTitle, itemNodeId } from '../graphUtils';

interface BacklinksPanelProps {
  workspace: WorkspaceData;
  item: ThesisItem;
  onNavigateToItem: (item: ThesisItem) => void;
  onOpenInGraph: (nodeId: string) => void;
}

export const BacklinksPanel: React.FC<BacklinksPanelProps> = ({
  workspace,
  item,
  onNavigateToItem,
  onOpenInGraph,
}) => {
  const connections = useMemo(() => getItemConnections(workspace, item), [workspace, item]);
  const totalCount =
    connections.directBacklinks.length +
    connections.outgoingLinks.length +
    connections.sharedTagItems.length +
    connections.sharedAuthorItems.length;

  return (
    <div className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Link2 size={13} className="text-[#6E6D68]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6E6D68]">
            Connections & Backlinks ({totalCount})
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenInGraph(itemNodeId(item.id))}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E0D9] bg-white text-[11px] font-medium text-[#4A4945] hover:text-[#1A1A18] hover:border-[#CFCBC2] transition-colors"
        >
          <Network size={12} />
          <span>Local Graph</span>
        </button>
      </div>

      {totalCount === 0 ? (
        <p className="text-xs text-[#8A8882]">
          No connections yet. Add shared tags, link notes with{' '}
          <code className="px-1 py-0.5 rounded bg-white border border-[#E7E5DF] text-[11px]">
            [[Note Title]]
          </code>
          , or connect this item in the Mind Map.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Direct Backlinks & Outgoing Links */}
          {(connections.directBacklinks.length > 0 || connections.outgoingLinks.length > 0) && (
            <div className="rounded-lg bg-white border border-[#ECEAE4] p-3 space-y-2">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#8A8882]">
                Direct Links & Backlinks
              </div>
              <div className="space-y-1.5">
                {connections.directBacklinks.map(({ item: target, reason }, idx) => (
                  <button
                    key={`bl-${target.id}-${idx}`}
                    type="button"
                    onClick={() => onNavigateToItem(target)}
                    className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[#FAF9F6] transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1A1A18] truncate">
                        {getItemDisplayTitle(target)}
                      </div>
                      <div className="text-[10.5px] text-[#8A8882] truncate">{reason}</div>
                    </div>
                    <ArrowUpRight
                      size={12}
                      className="text-[#BDBBB4] group-hover:text-[#1A1A18] shrink-0"
                    />
                  </button>
                ))}
                {connections.outgoingLinks.map(({ item: target, reason }, idx) => (
                  <button
                    key={`ol-${target.id}-${idx}`}
                    type="button"
                    onClick={() => onNavigateToItem(target)}
                    className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[#FAF9F6] transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1A1A18] truncate">
                        {getItemDisplayTitle(target)}
                      </div>
                      <div className="text-[10.5px] text-[#4C6882] truncate">{reason}</div>
                    </div>
                    <ArrowUpRight
                      size={12}
                      className="text-[#BDBBB4] group-hover:text-[#1A1A18] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shared Tags */}
          {connections.sharedTagItems.length > 0 && (
            <div className="rounded-lg bg-white border border-[#ECEAE4] p-3 space-y-2">
              <div className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#8A8882]">
                <Hash size={10} />
                <span>Related by Tags ({connections.sharedTagItems.length})</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {connections.sharedTagItems.slice(0, 6).map(({ item: target, sharedTags }) => (
                  <button
                    key={`st-${target.id}`}
                    type="button"
                    onClick={() => onNavigateToItem(target)}
                    className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[#FAF9F6] transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1A1A18] truncate">
                        {getItemDisplayTitle(target)}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {sharedTags.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] px-1.5 py-0.2 rounded bg-[#EFF5F1] text-[#3D5E4A]"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={12}
                      className="text-[#BDBBB4] group-hover:text-[#1A1A18] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shared Authors */}
          {connections.sharedAuthorItems.length > 0 && (
            <div className="rounded-lg bg-white border border-[#ECEAE4] p-3 space-y-2">
              <div className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#8A8882]">
                <Users size={10} />
                <span>Same Author ({connections.sharedAuthorItems.length})</span>
              </div>
              <div className="space-y-1.5">
                {connections.sharedAuthorItems.slice(0, 6).map(({ item: target, sharedAuthors }) => (
                  <button
                    key={`sa-${target.id}`}
                    type="button"
                    onClick={() => onNavigateToItem(target)}
                    className="w-full text-left flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[#FAF9F6] transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#1A1A18] truncate">
                        {getItemDisplayTitle(target)}
                      </div>
                      <div className="text-[10.5px] text-[#775982] truncate">
                        {sharedAuthors.join(', ')}
                      </div>
                    </div>
                    <ArrowUpRight
                      size={12}
                      className="text-[#BDBBB4] group-hover:text-[#1A1A18] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
