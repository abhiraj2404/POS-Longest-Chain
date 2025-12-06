import { X } from "lucide-react";
import type { Block } from "../types";

interface BlockDetailsModalProps {
  block: Block | null;
  blocks: Block[];
  isOpen: boolean;
  onClose: () => void;
  finalityHeight?: number;
}

/**
 * Finds the longest chain by tracing from the block with the highest height back to genesis
 */
function findLongestChain(blocks: Block[]): { chainIds: Set<string>; maxHeight: number } {
  if (blocks.length === 0) return { chainIds: new Set(), maxHeight: 0 };

  // Find the block with the highest height, using round as tie-breaker
  let tip = blocks[0];
  for (const block of blocks) {
    if (block.height > tip.height) {
      tip = block;
    } else if (block.height === tip.height && block.round > tip.round) {
      tip = block;
    }
  }

  // Trace back to genesis through parentId links
  const longestChainIds = new Set<string>();
  const blockMap = new Map(blocks.map((b) => [b.id, b]));

  let current: Block | undefined = tip;
  while (current) {
    longestChainIds.add(current.id);
    if (current.parentId === null) break;
    current = blockMap.get(current.parentId);
  }

  return { chainIds: longestChainIds, maxHeight: tip.height };
}

/**
 * Determines if a block is finalized based on the same logic used for visualization
 * A block is finalized if it's more than finalityHeight blocks deep from the tip AND part of the longest chain
 */
function isBlockFinalized(block: Block, blocks: Block[], finalityHeight: number = 6): boolean {
  const { chainIds: longestChainIds, maxHeight } = findLongestChain(blocks);
  // Gold/finalized: more than finalityHeight blocks deep from tip AND part of longest chain
  return maxHeight - block.height > finalityHeight && longestChainIds.has(block.id);
}

export default function BlockDetailsModal({ block, blocks, isOpen, onClose, finalityHeight = 6 }: BlockDetailsModalProps) {
  if (!isOpen || !block) {
    return null;
  }

  // Calculate finalization status dynamically
  const finalized = isBlockFinalized(block, blocks, finalityHeight);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      onClick={onClose}
    >
      <div
        className="bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4 border border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-2xl font-bold text-white">Block Details</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-1 rounded hover:bg-slate-700"
          >
            <X size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Block ID</label>
            <div className="mt-1 text-lg font-mono text-white break-all">{block.id}</div>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Round</label>
            <div className="mt-1 text-lg text-white">{block.round}</div>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Height</label>
            <div className="mt-1 text-lg text-white">{block.height}</div>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Proposer</label>
            <div className="mt-1 text-lg text-white">{block.proposer || "Genesis"}</div>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Parent Block ID</label>
            <div className="mt-1 text-lg font-mono text-white break-all">
              {block.parentId || "None (Genesis Block)"}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Finalization Status</label>
            <div className="mt-1">
              <span
                className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                  finalized
                    ? "bg-yellow-500 text-black"
                    : "bg-green-500 text-white"
                }`}
              >
                {finalized ? "Finalized" : "Pending Finalization"}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

