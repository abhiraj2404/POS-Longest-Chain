import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import type { Node } from "../types";

interface NetworkViewProps {
  nodes: Node[];
  currentLeaderId: string | null;
}

export default function NetworkView({ nodes, currentLeaderId }: NetworkViewProps) {
  const [isAnimating, setIsAnimating] = useState(false);
  const [previousLeaderId, setPreviousLeaderId] = useState<string | null>(null);

  // Calculate total stake for percentage calculation
  const totalStake = nodes.reduce((sum, node) => sum + node.stake, 0);

  // Trigger animation when leader changes
  useEffect(() => {
    if (currentLeaderId !== null && currentLeaderId !== previousLeaderId) {
      setIsAnimating(true);
      setPreviousLeaderId(currentLeaderId);

      // Reset animation after it completes
      const timer = setTimeout(() => {
        setIsAnimating(false);
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [currentLeaderId, previousLeaderId]);

  // Calculate stake percentage
  const getStakePercentage = (stake: number): number => {
    if (totalStake === 0) return 0;
    return (stake / totalStake) * 100;
  };

  return (
    <div className="w-full h-full p-6 bg-linear-to-br from-slate-900 to-slate-800 rounded-lg">
      <h2 className="text-2xl font-bold text-white mb-6">Network Nodes</h2>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {nodes.map((node) => {
          const isLeader = node.id === currentLeaderId;
          const stakePercent = getStakePercentage(node.stake);

          return (
            <div key={node.id} className="flex flex-col items-center relative">
              {/* Node Circle */}
              <div
                className={`relative w-20 h-20 rounded-full transition-all duration-500 ${
                  isLeader ? "ring-4 ring-yellow-400 ring-offset-2 ring-offset-slate-800" : "ring-2 ring-slate-600"
                } ${isAnimating && isLeader ? "leader-glow scale-110" : isLeader ? "leader-static scale-110" : ""}`}
                style={{
                  backgroundColor: node.color
                }}
              >
                {/* Leader Crown Badge */}
                {isLeader && (
                  <div className="absolute -top-2 -right-2 bg-yellow-400 rounded-full p-1 shadow-lg animate-bounce">
                    <Crown className="w-4 h-4 text-yellow-900" fill="currentColor" />
                  </div>
                )}

                {/* Node ID */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white font-bold text-sm drop-shadow-lg">{node.id}</span>
                </div>
              </div>

              {/* Stake Percentage */}
              <div className="mt-2 text-center">
                <p className="text-white font-semibold text-sm">{stakePercent.toFixed(1)}%</p>
                <p className="text-slate-400 text-xs">{node.stake} stake</p>
              </div>

              {/* Leader Badge Text */}
              {isLeader && (
                <div className="mt-1 px-2 py-0.5 bg-yellow-400 text-yellow-900 text-xs font-bold rounded-full animate-pulse">Leader</div>
              )}
            </div>
          );
        })}
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes leaderGlow {
          0% {
            transform: scale(1.1);
            box-shadow: 0 0 20px rgba(250, 204, 21, 0.6), 0 0 40px rgba(250, 204, 21, 0.4);
          }
          50% {
            transform: scale(1.15);
            box-shadow: 0 0 40px rgba(250, 204, 21, 1), 0 0 80px rgba(250, 204, 21, 0.8);
          }
          100% {
            transform: scale(1.1);
            box-shadow: 0 0 20px rgba(250, 204, 21, 0.6), 0 0 40px rgba(250, 204, 21, 0.4);
          }
        }

        @keyframes leaderScale {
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

        .leader-glow {
          animation: leaderGlow 1s ease-in-out, leaderScale 0.6s ease-out;
        }

        .leader-static {
          box-shadow: 0 0 20px rgba(250, 204, 21, 0.6), 0 0 40px rgba(250, 204, 21, 0.4);
        }
      `}</style>
    </div>
  );
}
