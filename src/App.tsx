import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { ConsensusEngine } from "./engine/ConsensusEngine";
import NetworkView from "./components/NetworkView";
import BlockchainGraph from "./components/BlockchainGraph";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { Block, Node } from "./types";

// Initial nodes for the simulation
const initialNodes: Node[] = [
  { id: "node1", stake: 30, color: "#3b82f6", chain: [] },
  { id: "node2", stake: 25, color: "#ef4444", chain: [] },
  { id: "node3", stake: 20, color: "#10b981", chain: [] },
  { id: "node4", stake: 15, color: "#f59e0b", chain: [] },
  { id: "node5", stake: 10, color: "#8b5cf6", chain: [] }
];

interface LivenessDataPoint {
  round: number;
  height: number;
}

function App() {
  // Initialize the consensus engine (persists across renders)
  const engine = useMemo(() => new ConsensusEngine(initialNodes), []);

  // State management
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [currentLeaderId, setCurrentLeaderId] = useState<string | null>(null);
  const [livenessData, setLivenessData] = useState<LivenessDataPoint[]>([]);
  const [isAutoPlay, setIsAutoPlay] = useState<boolean>(false);

  // Auto-play interval ref
  const autoPlayIntervalRef = useRef<number | null>(null);

  // Initialize state from engine on mount
  useEffect(() => {
    const state = engine.getState();
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);

    // Initialize liveness data with genesis block
    setLivenessData([
      { round: 0, height: 1 } // Genesis block
    ]);
  }, [engine]);

  // Handle advancing a round
  const handleAdvanceRound = useCallback(() => {
    const { leaderId } = engine.advanceRound();
    const state = engine.getState();

    // Update all state
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
    setCurrentLeaderId(leaderId);
  }, [engine]);

  // Auto-play functionality
  useEffect(() => {
    if (isAutoPlay) {
      autoPlayIntervalRef.current = window.setInterval(() => {
        handleAdvanceRound();
      }, 2000); // Advance every 2 seconds
    } else {
      if (autoPlayIntervalRef.current !== null) {
        clearInterval(autoPlayIntervalRef.current);
        autoPlayIntervalRef.current = null;
      }
    }

    return () => {
      if (autoPlayIntervalRef.current !== null) {
        clearInterval(autoPlayIntervalRef.current);
      }
    };
  }, [isAutoPlay, handleAdvanceRound]);

  // Calculate longest chain height for liveness data
  const calculateChainHeight = (blocks: Block[]): number => {
    if (blocks.length === 0) return 0;
    if (blocks.length === 1) return 1;

    const tip = blocks.reduce((max, blk) => (blk.round > max.round ? blk : max), blocks[0]);
    let height = 1;
    let current: Block | undefined = tip;
    const blockMap = new Map(blocks.map((b) => [b.id, b]));

    while (current && current.parentId !== null) {
      height++;
      current = blockMap.get(current.parentId);
    }

    return height;
  };

  // Update liveness data when blocks change
  useEffect(() => {
    if (blocks.length > 0) {
      const height = calculateChainHeight(blocks);
      setLivenessData((prev) => {
        const lastEntry = prev[prev.length - 1];
        // If this is a new round, add new data point
        if (!lastEntry || currentRound > lastEntry.round) {
          return [...prev, { round: currentRound, height }];
        }
        // If same round, update the last entry
        if (lastEntry.round === currentRound) {
          return [...prev.slice(0, -1), { round: currentRound, height }];
        }
        return prev;
      });
    }
  }, [blocks, currentRound]);

  return (
    <div className="w-screen h-screen bg-slate-950 text-white flex overflow-hidden">
      {/* Left Sidebar - 20% width */}
      <div className="w-[20%] border-r border-slate-800 flex flex-col p-6 gap-6 overflow-y-auto">
        {/* Title */}
        <h1 className="text-3xl font-bold text-white mb-4">PoS Consensus</h1>

        {/* Advance Round Button */}
        <button
          onClick={handleAdvanceRound}
          disabled={isAutoPlay}
          className={`px-6 py-4 text-lg font-semibold rounded-lg transition-all ${
            isAutoPlay ? "bg-slate-700 text-slate-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 active:scale-95 text-white"
          }`}
        >
          Advance Round
        </button>

        {/* Auto-Play Toggle */}
        <button
          onClick={() => setIsAutoPlay(!isAutoPlay)}
          className={`px-6 py-4 text-lg font-semibold rounded-lg transition-all ${
            isAutoPlay ? "bg-green-600 hover:bg-green-700 active:scale-95 text-white" : "bg-slate-700 hover:bg-slate-600 text-white"
          }`}
        >
          {isAutoPlay ? "Stop Auto-Play" : "Start Auto-Play"}
        </button>

        {/* Round Info */}
        <div className="mt-4 p-4 bg-slate-900 rounded-lg">
          <p className="text-slate-400 text-sm">Current Round</p>
          <p className="text-2xl font-bold">{currentRound}</p>
        </div>

        {/* Liveness Chart */}
        <div className="mt-auto mb-4">
          <h3 className="text-lg font-semibold mb-4">Chain Height Over Time</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={livenessData}>
                <XAxis dataKey="round" stroke="#64748b" tick={{ fill: "#94a3b8" }} />
                <YAxis dataKey="height" stroke="#64748b" tick={{ fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1e293b",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    color: "#fff"
                  }}
                  labelStyle={{ color: "#94a3b8" }}
                />
                <Line
                  type="monotone"
                  dataKey="height"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: "#3b82f6", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Main Content - 80% width */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Half - Network View (40% height) */}
        <div className="h-[40%] border-b border-slate-800 p-6">
          <NetworkView nodes={nodes} currentLeaderId={currentLeaderId} />
        </div>

        {/* Bottom Half - Blockchain Graph (60% height) */}
        <div className="flex-1 p-6">
          <BlockchainGraph blocks={blocks} currentRound={currentRound} />
        </div>
      </div>
    </div>
  );
}

export default App;
