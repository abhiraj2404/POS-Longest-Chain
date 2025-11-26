import { useEffect, useState } from "react";
import type { Node } from "../types";
import { Crown } from "lucide-react";

interface NetworkViewProps {
  nodes: Node[];
  currentLeaderId: string | null;
  selectedNodeId: string | null;
  globalHeight: number;
  onNodeClick: (nodeId: string) => void;
  onSyncNode: (nodeId: string) => void;
}

export default function NetworkView({ nodes, currentLeaderId, selectedNodeId, globalHeight, onNodeClick, onSyncNode }: NetworkViewProps) {
  const [prevLeaderId, setPrevLeaderId] = useState<string | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  // Calculate total stake for percentage calculation
  const totalStake = nodes.reduce((sum, node) => sum + node.stake, 0);

  // Trigger animation when leader changes
  useEffect(() => {
    if (currentLeaderId && currentLeaderId !== prevLeaderId) {
      setIsAnimating(true);
      setPrevLeaderId(currentLeaderId);

      // Reset animation after it completes
      const timer = setTimeout(() => {
        setIsAnimating(false);
      }, 600); // Match animation duration

      return () => clearTimeout(timer);
    }
  }, [currentLeaderId, prevLeaderId]);

  const calculateStakePercentage = (stake: number): number => {
    if (totalStake === 0) return 0;
    return (stake / totalStake) * 100;
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-gray-200">Network View</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {nodes.map((node) => {
          const isLeader = node.id === currentLeaderId;
          const isSelected = node.id === selectedNodeId;
          const nodeHeight = node.chain.length > 0 ? Math.max(...node.chain.map((block) => block.height)) : 0;
          const stakePercent = calculateStakePercentage(node.stake);

          return (
            <div key={node.id} className="flex flex-col items-center space-y-2 cursor-pointer" onClick={() => onNodeClick(node.id)}>
              {/* Node Circle */}
              <div className="relative">
                {/* Glowing border for leader */}
                {isLeader && (
                  <div
                    className={`absolute inset-0 rounded-full ${isAnimating ? "animate-pulse-ring" : ""}`}
                    style={{
                      background: `radial-gradient(circle, rgba(255, 215, 0, 0.6) 0%, transparent 70%)`,
                      filter: "blur(8px)",
                      transform: "scale(1.3)",
                      animation: isAnimating ? "leader-glow 0.6s ease-out" : undefined
                    }}
                  />
                )}

                {/* Leader Badge */}
                {isLeader && (
                  <div
                    className={`absolute -top-2 -right-2 bg-yellow-400 text-yellow-900 rounded-full p-1 shadow-lg ${
                      isAnimating ? "animate-bounce-in" : ""
                    }`}
                    style={{
                      animation: isAnimating ? "bounce-in 0.6s ease-out" : undefined
                    }}
                  >
                    <Crown size={16} className="fill-current" />
                  </div>
                )}

                {/* Node Circle */}
                <div
                  className={`relative w-20 h-20 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg border-4 transition-all duration-300 ${
                    isLeader ? "border-yellow-400 shadow-yellow-400/50 scale-110" : "border-gray-300 dark:border-gray-600"
                  } ${isSelected && !isLeader ? "ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-950" : ""}`}
                  style={{
                    backgroundColor: node.color,
                    animation: isAnimating && isLeader ? "pulse-scale 0.6s ease-out" : undefined
                  }}
                >
                  {node.id.slice(0, 2).toUpperCase()}
                </div>

                {/* Leader Label */}
                {isLeader && (
                  <div
                    className={`absolute -bottom-6 left-1/2 transform -translate-x-1/2 bg-yellow-400 text-yellow-900 text-xs font-bold px-2 py-1 rounded-full whitespace-nowrap ${
                      isAnimating ? "animate-fade-in" : ""
                    }`}
                    style={{
                      animation: isAnimating ? "fade-in 0.6s ease-out" : undefined
                    }}
                  >
                    Leader
                  </div>
                )}
              </div>

              {/* Node Info */}
              <div className="text-center mt-2">
                <div className="text-sm font-semibold text-gray-700 dark:text-gray-300">{node.id}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{stakePercent.toFixed(1)}% stake</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{node.stake} tokens</div>
              </div>

              {nodeHeight < globalHeight && (
                <button
                  className="mt-2 px-3 py-1 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-full shadow-md transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSyncNode(node.id);
                  }}
                >
                  Sync ↻
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes leader-glow {
          0% {
            opacity: 0;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.5);
          }
          100% {
            opacity: 0.8;
            transform: scale(1.3);
          }
        }

        @keyframes pulse-scale {
          0% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.2);
          }
          100% {
            transform: scale(1.1);
          }
        }

        @keyframes bounce-in {
          0% {
            opacity: 0;
            transform: scale(0) translateY(-10px);
          }
          60% {
            transform: scale(1.2) translateY(0);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }

        @keyframes fade-in {
          0% {
            opacity: 0;
            transform: translateX(-50%) translateY(-5px);
          }
          100% {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }

        .animate-pulse-ring {
          animation: leader-glow 0.6s ease-out;
        }

        .animate-bounce-in {
          animation: bounce-in 0.6s ease-out;
        }

        .animate-fade-in {
          animation: fade-in 0.6s ease-out;
        }
      `}</style>
    </div>
  );
}
