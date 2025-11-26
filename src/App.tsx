import { useState, useEffect, useMemo, useRef } from "react";
import { ConsensusEngine } from "./engine/ConsensusEngine";
import NetworkView from "./components/NetworkView";
import BlockchainGraph from "./components/BlockchainGraph";
import type { Block, Node } from "./types";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Play, Pause } from "lucide-react";
import { initialNodes, AUTO_PLAY_INTERVAL_MS } from "./config";

interface LivenessDataPoint {
  round: number;
  height: number;
}

function App() {
  // Initialize the engine once (useMemo to prevent recreation)
  const engine = useMemo(() => new ConsensusEngine(initialNodes), []);

  // State variables
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [currentLeaderId, setCurrentLeaderId] = useState<string | null>(null);
  const [livenessData, setLivenessData] = useState<LivenessDataPoint[]>([{ round: 0, height: 1 }]);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Auto-play interval ref
  const autoPlayIntervalRef = useRef<number | null>(null);

  // Initialize state from engine on mount
  useEffect(() => {
    const state = engine.getState();
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
  }, []);

  // Advance round function
  const handleAdvanceRound = () => {
    const { leaderId } = engine.advanceRound();
    const state = engine.getState();

    // Update all state variables
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
    setCurrentLeaderId(leaderId);

    // Update liveness data (height = longest chain length)
    const longestChainTip = engine.getLongestChainTip(state.globalBlocks);
    const height = longestChainTip ? longestChainTip.round + 1 : 1;

    setLivenessData((prev) => [...prev, { round: state.currentRound, height }]);
  };

  // Auto-play functionality
  useEffect(() => {
    if (isAutoPlaying) {
      autoPlayIntervalRef.current = window.setInterval(() => {
        handleAdvanceRound();
      }, AUTO_PLAY_INTERVAL_MS);
    } else {
      if (autoPlayIntervalRef.current !== null) {
        clearInterval(autoPlayIntervalRef.current);
        autoPlayIntervalRef.current = null;
      }
    }

    // Cleanup on unmount or when auto-play stops
    return () => {
      if (autoPlayIntervalRef.current !== null) {
        clearInterval(autoPlayIntervalRef.current);
      }
    };
  }, [isAutoPlaying]);

  // Helper to get longest chain height
  const getLongestChainHeight = (): number => {
    if (blocks.length === 0) return 0;
    const maxRound = Math.max(...blocks.map((b) => b.round));
    return maxRound + 1;
  };

  // Prune dead branches handler
  const handlePruneDeadBranches = () => {
    engine.pruneDeadBranches();
    const state = engine.getState();
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
  };

  // Node click handler for perspective view
  const handleNodeClick = (nodeId: string) => {
    if (selectedNodeId === nodeId) {
      // Toggle off / return to Global View
      setSelectedNodeId(null);
    } else {
      // Set to selected node
      setSelectedNodeId(nodeId);
    }
  };

  // Determine which blocks to display
  const blocksToDisplay = useMemo(() => {
    if (selectedNodeId === null) {
      return blocks;
    }
    // Find the selected node and use its chain
    const selectedNode = nodes.find((node) => node.id === selectedNodeId);
    return selectedNode ? selectedNode.chain : blocks;
  }, [selectedNodeId, nodes, blocks]);

  // Global height of the best chain
  const globalHeight = useMemo(() => {
    if (blocks.length === 0) {
      return 0;
    }
    const tip = engine.getLongestChainTip(blocks);
    return tip ? tip.height : 0;
  }, [blocks, engine]);

  const handleSyncNode = (nodeId: string) => {
    engine.syncNode(nodeId);
    const state = engine.getState();
    setNodes(state.nodes);
    setBlocks(state.globalBlocks);
  };

  return (
    <div className="w-screen h-screen bg-slate-950 text-white flex overflow-hidden">
      {/* Left Sidebar (20% width) */}
      <div className="w-[20%] flex flex-col p-6 border-r border-slate-800">
        {/* Title */}
        <h1 className="text-3xl font-bold mb-8 text-blue-400">PoS Consensus</h1>

        {/* Advance Round Button */}
        <button
          onClick={handleAdvanceRound}
          disabled={isAutoPlaying}
          className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed text-white font-bold text-lg rounded-lg mb-4 transition-colors"
        >
          Advance Round
        </button>

        {/* Auto-Play Toggle */}
        <button
          onClick={() => setIsAutoPlaying(!isAutoPlaying)}
          className={`w-full py-4 px-6 flex items-center justify-center gap-2 font-bold text-lg rounded-lg mb-4 transition-colors ${
            isAutoPlaying ? "bg-red-600 hover:bg-red-700 text-white" : "bg-green-600 hover:bg-green-700 text-white"
          }`}
        >
          {isAutoPlaying ? (
            <>
              <Pause size={20} />
              Pause
            </>
          ) : (
            <>
              <Play size={20} />
              Auto-Play
            </>
          )}
        </button>

        {/* Prune Dead Forks Button */}
        <button
          onClick={handlePruneDeadBranches}
          disabled={isAutoPlaying}
          className="w-full py-4 px-6 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-800 disabled:cursor-not-allowed text-white font-bold text-lg rounded-lg mb-6 transition-colors"
        >
          Prune Dead Forks
        </button>

        {/* Stats */}
        <div className="mb-6 space-y-2">
          <div className="text-sm text-gray-400">Current Round</div>
          <div className="text-2xl font-bold">{currentRound}</div>
          <div className="text-sm text-gray-400 mt-4">Chain Height</div>
          <div className="text-2xl font-bold">{getLongestChainHeight()}</div>
          <div className="text-sm text-gray-400 mt-4">Total Blocks</div>
          <div className="text-2xl font-bold">{blocks.length}</div>
        </div>

        {/* Liveness Chart */}
        <div className="flex-1 min-h-0">
          <h2 className="text-lg font-semibold mb-4 text-gray-300">Chain Height Over Time</h2>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={livenessData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="round" stroke="#94a3b8" style={{ fontSize: "12px" }} />
              <YAxis
                stroke="#94a3b8"
                style={{ fontSize: "12px" }}
                label={{
                  value: "Height",
                  angle: -90,
                  position: "insideLeft",
                  style: { fill: "#94a3b8" }
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  color: "#fff"
                }}
              />
              <Line
                type="monotone"
                dataKey="height"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: "#3b82f6", r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Main Content (80% width) */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Half (40% height): Network View */}
        <div className="h-[40%] border-b border-slate-800 overflow-auto">
          <NetworkView
            nodes={nodes}
            currentLeaderId={currentLeaderId}
            selectedNodeId={selectedNodeId}
            globalHeight={globalHeight}
            onNodeClick={handleNodeClick}
            onSyncNode={handleSyncNode}
          />
        </div>

        {/* Bottom Half (60% height): Blockchain Graph */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {/* View Header */}
          <div className="px-6 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold text-gray-300">
                {selectedNodeId === null ? "Current View: Global Network (God Mode)" : `Current View: Node ${selectedNodeId}'s Perspective`}
              </h3>
              {selectedNodeId !== null && (
                <button
                  onClick={() => setSelectedNodeId(null)}
                  className="px-3 py-1 text-sm bg-slate-700 hover:bg-slate-600 text-white rounded-md transition-colors"
                >
                  Reset View
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <BlockchainGraph blocks={blocksToDisplay} currentRound={currentRound} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
