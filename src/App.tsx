import { useState, useEffect, useMemo, useRef } from "react";
import { ConsensusEngine } from "./engine/ConsensusEngine";
import NetworkView from "./components/NetworkView";
import BlockchainGraph from "./components/BlockchainGraph";
import BlockDetailsModal from "./components/BlockDetailsModal";
import type { Block, Node } from "./types";
import { Play, Pause, RotateCcw } from "lucide-react";
import { initialNodes } from "./config";

function App() {
  // Config state
  const [finalityHeight, setFinalityHeight] = useState<number>(6);
  const [networkLatencyChance, setNetworkLatencyChance] = useState<number>(0.5);
  const [autoPlayIntervalMs, setAutoPlayIntervalMs] = useState<number>(3000);
  const [syncIntervalRound, setSyncIntervalRound] = useState<number>(5);

  // Initialize the engine once (useMemo to prevent recreation)
  const engine = useMemo(() => new ConsensusEngine(initialNodes, networkLatencyChance, finalityHeight, syncIntervalRound), []);

  // Update engine config when values change
  useEffect(() => {
    engine.updateConfig(networkLatencyChance, finalityHeight, syncIntervalRound);
  }, [engine, networkLatencyChance, finalityHeight, syncIntervalRound]);

  // State variables
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [currentLeaderId, setCurrentLeaderId] = useState<string | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<Block | null>(null);
  const [stakeInputs, setStakeInputs] = useState<Record<string, string>>({});

  // Auto-play interval ref
  const autoPlayIntervalRef = useRef<number | null>(null);

  // Initialize state from engine on mount
  useEffect(() => {
    const state = engine.getState();
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
    // Initialize stake inputs with node values
    const initialInputs: Record<string, string> = {};
    state.nodes.forEach((node) => {
      initialInputs[node.id] = node.stake.toString();
    });
    setStakeInputs(initialInputs);
  }, []);

  // Update stake inputs when nodes change (from external sources like reset)
  useEffect(() => {
    setStakeInputs((prevInputs) => {
      const updatedInputs: Record<string, string> = {};
      nodes.forEach((node) => {
        // Only update if the input doesn't exist or if the actual node stake changed
        // This preserves user typing while allowing external updates (like reset)
        if (!prevInputs[node.id] || Number(prevInputs[node.id]) !== node.stake) {
          updatedInputs[node.id] = node.stake.toString();
        } else {
          updatedInputs[node.id] = prevInputs[node.id];
        }
      });
      return updatedInputs;
    });
  }, [nodes]);

  // Advance round function
  const handleAdvanceRound = () => {
    const { leaderId } = engine.advanceRound();
    const state = engine.getState();

    // Update all state variables
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
    setCurrentLeaderId(leaderId);
  };

  // Auto-play functionality
  useEffect(() => {
    if (isAutoPlaying) {
      autoPlayIntervalRef.current = window.setInterval(() => {
        handleAdvanceRound();
      }, autoPlayIntervalMs);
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
  }, [isAutoPlaying, autoPlayIntervalMs]);

  // Helper to get longest chain height
  const getLongestChainHeight = (): number => {
    if (blocks.length === 0) return 0;
    const maxRound = Math.max(...blocks.map((b) => b.round));
    return maxRound + 1;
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

  // Update node stake handler
  const handleUpdateNodeStake = (nodeId: string, newStake: number) => {
    engine.updateNodeStake(nodeId, newStake);
    const state = engine.getState();
    setNodes(state.nodes);
  };

  // Reset simulation handler
  const handleResetSimulation = () => {
    // Stop auto-play if it's running
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
    }

    // Reset the engine
    engine.reset(initialNodes);
    const state = engine.getState();

    // Reset all state variables
    setBlocks(state.globalBlocks);
    setNodes(state.nodes);
    setCurrentRound(state.currentRound);
    setCurrentLeaderId(null);
    setSelectedNodeId(null);
    setSelectedBlock(null);
  };

  // Block click handler
  const handleBlockClick = (blockId: string) => {
    const block = blocksToDisplay.find((b) => b.id === blockId);
    if (block) {
      setSelectedBlock(block);
    }
  };

  return (
    <div className="w-screen h-screen bg-slate-950 text-white flex overflow-hidden">
      {/* Left Sidebar (20% width) */}
      <div className="w-[20%] flex flex-col p-6 border-r border-slate-800 overflow-y-auto">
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

        {/* Reset Simulation Button */}
        <button
          onClick={handleResetSimulation}
          disabled={isAutoPlaying}
          className="w-full py-4 px-6 bg-red-600 hover:bg-red-700 disabled:bg-red-800 disabled:cursor-not-allowed text-white font-bold text-lg rounded-lg mb-6 flex items-center justify-center gap-2 transition-colors"
        >
          <RotateCcw size={20} />
          Reset Simulation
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

        {/* Configuration Controls */}
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-gray-300 mb-4">Configuration</h2>

          {/* Finality Height */}
          <div>
            <label className="block text-sm font-semibold text-gray-400 mb-2">
              Finality Height: {finalityHeight}
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={finalityHeight}
              onChange={(e) => setFinalityHeight(Number(e.target.value))}
              disabled={isAutoPlaying}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="text-xs text-gray-500 mt-1">Blocks deep from tip to be finalized</div>
          </div>

          {/* Network Latency Chance */}
          <div>
            <label className="block text-sm font-semibold text-gray-400 mb-2">
              Network Latency Chance: {(networkLatencyChance * 100).toFixed(0)}%
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={networkLatencyChance}
              onChange={(e) => setNetworkLatencyChance(Number(e.target.value))}
              disabled={isAutoPlaying}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="text-xs text-gray-500 mt-1">Probability of block propagation delay</div>
          </div>

          {/* Auto-Play Interval */}
          <div>
            <label className="block text-sm font-semibold text-gray-400 mb-2">
              Auto-Play Interval: {autoPlayIntervalMs}ms
            </label>
            <input
              type="range"
              min="500"
              max="10000"
              step="100"
              value={autoPlayIntervalMs}
              onChange={(e) => setAutoPlayIntervalMs(Number(e.target.value))}
              disabled={isAutoPlaying}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="text-xs text-gray-500 mt-1">Time between rounds in auto-play</div>
          </div>

          {/* Sync Interval Round */}
          <div>
            <label className="block text-sm font-semibold text-gray-400 mb-2">
              Sync Interval Round: {syncIntervalRound}
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={syncIntervalRound}
              onChange={(e) => setSyncIntervalRound(Number(e.target.value))}
              disabled={isAutoPlaying}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="text-xs text-gray-500 mt-1">Rounds between automatic node syncing</div>
          </div>
        </div>

        {/* Node Stake Configuration */}
        <div className="space-y-4 mt-6">
          <h2 className="text-lg font-semibold text-gray-300 mb-4">Node Stakes</h2>
          {nodes.map((node) => {
            const totalStake = nodes.reduce((sum, n) => sum + n.stake, 0);
            const stakePercent = totalStake > 0 ? (node.stake / totalStake) * 100 : 0;
            
            return (
              <div key={node.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-gray-400 flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: node.color }}
                    />
                    {node.id}
                  </label>
                  <div className="text-xs text-gray-500">
                    {stakePercent.toFixed(1)}%
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={stakeInputs[node.id] ?? node.stake.toString()}
                    onFocus={(e) => {
                      // Select all text when focused, especially if value is "0"
                      e.target.select();
                    }}
                    onChange={(e) => {
                      let inputValue = e.target.value;
                      
                      // Fix the "020" issue: if value starts with "0" followed by digits, remove leading zero
                      // But allow "0" by itself
                      if (inputValue.length > 1 && inputValue.startsWith("0") && /^0\d+$/.test(inputValue)) {
                        inputValue = inputValue.replace(/^0+/, "") || "0";
                        // Update the input field value directly
                        e.target.value = inputValue;
                      }
                      
                      // Update local input state immediately for responsive typing
                      setStakeInputs((prev) => ({
                        ...prev,
                        [node.id]: inputValue
                      }));
                      // Update actual stake if value is valid
                      const numValue = Number(inputValue);
                      if (inputValue === "" || (!isNaN(numValue) && numValue >= 0)) {
                        if (inputValue === "") {
                          // Allow empty input while typing
                          return;
                        }
                        handleUpdateNodeStake(node.id, numValue);
                      }
                    }}
                    onBlur={(e) => {
                      // On blur, ensure the value is valid, default to 0 if empty or invalid
                      const numValue = Number(e.target.value);
                      const finalValue = isNaN(numValue) || numValue < 0 || e.target.value === "" ? 0 : numValue;
                      setStakeInputs((prev) => ({
                        ...prev,
                        [node.id]: finalValue.toString()
                      }));
                      handleUpdateNodeStake(node.id, finalValue);
                    }}
                    disabled={isAutoPlaying}
                    className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <span className="text-xs text-gray-500">tokens</span>
                </div>
              </div>
            );
          })}
          <div className="text-xs text-gray-500 mt-2">
            Total: {nodes.reduce((sum, n) => sum + n.stake, 0)} tokens
          </div>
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
            <BlockchainGraph
              blocks={blocksToDisplay}
              currentRound={currentRound}
              onBlockClick={handleBlockClick}
              finalityHeight={finalityHeight}
            />
          </div>
        </div>
      </div>

      {/* Block Details Modal */}
      <BlockDetailsModal
        block={selectedBlock}
        blocks={blocksToDisplay}
        isOpen={selectedBlock !== null}
        onClose={() => setSelectedBlock(null)}
        finalityHeight={finalityHeight}
      />
    </div>
  );
}

export default App;
