import type { Block, Node, SimulationState } from "../types";

export class ConsensusEngine {
  private state: SimulationState;
  private networkLatencyChance: number;
  private finalityHeight: number;
  private syncIntervalRound: number;

  constructor(
    initialNodes: Node[],
    networkLatencyChance: number = 0.5,
    finalityHeight: number = 6,
    syncIntervalRound: number = 5
  ) {
    this.networkLatencyChance = networkLatencyChance;
    this.finalityHeight = finalityHeight;
    this.syncIntervalRound = syncIntervalRound;
    // Create Genesis block
    const genesisBlock: Block = {
      id: "genesis",
      parentId: null,
      round: 0,
      height: 1,
      proposer: "",
      isFinalized: true
    };

    // Initialize each node's chain with Genesis block
    const nodes = initialNodes.map((node) => ({
      ...node,
      chain: [genesisBlock]
    }));

    // Initialize state
    this.state = {
      nodes,
      globalBlocks: [genesisBlock],
      currentRound: 0
    };
  }

  /**
   * Selects a leader using weighted random selection based on stake
   */
  selectLeader(nodes: Node[]): Node {
    // Calculate total stake
    const totalStake = nodes.reduce((sum, node) => sum + node.stake, 0);

    if (totalStake === 0) {
      // Fallback: if no stake, select randomly
      return nodes[Math.floor(Math.random() * nodes.length)];
    }

    // Generate random number between 0 and totalStake
    const random = Math.random() * totalStake;

    // Find the node based on weighted probability
    let cumulativeStake = 0;
    for (const node of nodes) {
      cumulativeStake += node.stake;
      if (random <= cumulativeStake) {
        return node;
      }
    }

    // Fallback: return last node (shouldn't reach here)
    return nodes[nodes.length - 1];
  }

  /**
   * Finds the block with the highest height (the tip of the longest chain)
   * Ensures the candidate block is fully connected back to genesis within
   * the provided block set. If there's a tie in height, breaks the tie by
   * picking the one with the highest round.
   */
  getLongestChainTip(blocks: Block[]): Block | null {
    if (blocks.length === 0) {
      return null;
    }

    const blockMap = new Map(blocks.map((block) => [block.id, block]));
    const connectivityMemo = new Map<string, boolean>();

    const isConnectedToGenesis = (block: Block): boolean => {
      if (connectivityMemo.has(block.id)) {
        return connectivityMemo.get(block.id)!;
      }

      // Genesis detection: parentId === null or height <= 1 or explicit id match
      if (block.parentId === null || block.height <= 1 || block.id === "gen" || block.id === "genesis") {
        connectivityMemo.set(block.id, true);
        return true;
      }

      const parent = blockMap.get(block.parentId);
      if (!parent) {
        connectivityMemo.set(block.id, false);
        return false;
      }

      const connected = isConnectedToGenesis(parent);
      connectivityMemo.set(block.id, connected);
      return connected;
    };

    // Filter to only blocks that are fully connected to genesis
    const connectedBlocks = blocks.filter((block) => isConnectedToGenesis(block));
    if (connectedBlocks.length === 0) {
      return null;
    }

    // Find block with maximum height, using round as tie-breaker
    let tip = connectedBlocks[0];
    for (const block of connectedBlocks) {
      if (block.height > tip.height) {
        tip = block;
      } else if (block.height === tip.height && block.round > tip.round) {
        tip = block;
      }
    }

    return tip;
  }

  /**
   * Manually syncs a node to the best-known global chain.
   * This replaces the node's local chain with the global longest chain.
   */
  syncNode(nodeId: string): void {
    const nodeIndex = this.state.nodes.findIndex((node) => node.id === nodeId);
    if (nodeIndex === -1) {
      return;
    }

    const tip = this.getLongestChainTip(this.state.globalBlocks);
    if (!tip) {
      return;
    }

    const blockMap = new Map(this.state.globalBlocks.map((block) => [block.id, block]));
    const syncedChain: Block[] = [];
    let current: Block | undefined = tip;

    while (current) {
      syncedChain.unshift(current);
      if (current.parentId === null) {
        break;
      }
      current = blockMap.get(current.parentId);
    }

    this.state.nodes[nodeIndex] = {
      ...this.state.nodes[nodeIndex],
      chain: syncedChain
    };
  }

  /**
   * Advances the simulation by one round:
   * - Increments round number
   * - Selects a leader
   * - Leader creates a new block pointing to their longest chain tip
   * - Adds block to globalBlocks
   * - Updates leader's chain
   * - Returns the new block and leader ID
   */
  advanceRound(): { block: Block; leaderId: string } {
    // Increment round
    this.state.currentRound++;

    // Select leader from current nodes
    const leader = this.selectLeader(this.state.nodes);

    // Get the longest chain tip from leader's local chain
    const chainTip = this.getLongestChainTip(leader.chain);

    if (!chainTip) {
      throw new Error("No chain tip found - this should not happen");
    }

    // Create new block
    const newBlock: Block = {
      id: `block-${this.state.currentRound}-${leader.id}`,
      parentId: chainTip.id,
      round: this.state.currentRound,
      height: chainTip.height + 1,
      proposer: leader.id,
      isFinalized: false
    };

    // Add to global blocks
    this.state.globalBlocks.push(newBlock);

    // Probabilistic Broadcast: Update nodes' chains based on network latency simulation
    this.state.nodes = this.state.nodes.map((node) => {
      // Leader ALWAYS receives the new block immediately
      if (node.id === leader.id) {
        return {
          ...node,
          chain: [...node.chain, newBlock]
        };
      }

      // Other nodes have chance to receive the block (simulating network latency)
      if (Math.random() > this.networkLatencyChance) {
        // Node received the block - only add if parent exists in their local chain
        const hasParent = node.chain.some((block) => block.id === newBlock.parentId);

        if (hasParent) {
          return {
            ...node,
            chain: [...node.chain, newBlock]
          };
        }
      }

      // Node missed the block or doesn't have the parent - do nothing, their chain stays the same
      return node;
    });

    // Automatically prune dead branches after processing the round
    this.pruneDeadBranches();

    // Automatic background syncing
    if (this.state.currentRound % this.syncIntervalRound === 0) {
      // Calculate global max height
      const globalTip = this.getLongestChainTip(this.state.globalBlocks);
      const globalMaxHeight = globalTip ? globalTip.height : 0;

      // Find lagging nodes
      const laggingNodes = this.state.nodes.filter((node) => {
        const nodeMaxHeight = node.chain.length > 0 ? Math.max(...node.chain.map((b) => b.height)) : 0;
        return nodeMaxHeight < globalMaxHeight;
      });

      // If there are lagging nodes, sync one random node
      if (laggingNodes.length > 0) {
        const randomIndex = Math.floor(Math.random() * laggingNodes.length);
        const targetNode = laggingNodes[randomIndex];

        // Sync the target node using the same logic as syncNode
        if (globalTip) {
          const blockMap = new Map(this.state.globalBlocks.map((block) => [block.id, block]));
          const syncedChain: Block[] = [];
          let current: Block | undefined = globalTip;

          while (current) {
            syncedChain.unshift(current);
            if (current.parentId === null) {
              break;
            }
            current = blockMap.get(current.parentId);
          }

          // Update the target node's chain
          const nodeIndex = this.state.nodes.findIndex((n) => n.id === targetNode.id);
          if (nodeIndex !== -1) {
            this.state.nodes[nodeIndex] = {
              ...this.state.nodes[nodeIndex],
              chain: syncedChain
            };
          }
        }
      }
    }

    return {
      block: newBlock,
      leaderId: leader.id
    };
  }

  /**
   * Get the current simulation state
   */
  getState(): SimulationState {
    return {
      nodes: this.state.nodes.map((node) => ({ ...node })),
      globalBlocks: [...this.state.globalBlocks],
      currentRound: this.state.currentRound
    };
  }

  /**
   * Get the current round number
   */
  getCurrentRound(): number {
    return this.state.currentRound;
  }

  /**
   * Updates configuration values
   */
  updateConfig(networkLatencyChance: number, finalityHeight: number, syncIntervalRound: number): void {
    this.networkLatencyChance = networkLatencyChance;
    this.finalityHeight = finalityHeight;
    this.syncIntervalRound = syncIntervalRound;
  }

  /**
   * Updates the stake of a specific node
   */
  updateNodeStake(nodeId: string, newStake: number): void {
    if (newStake < 0) {
      return; // Prevent negative stakes
    }

    const nodeIndex = this.state.nodes.findIndex((node) => node.id === nodeId);
    if (nodeIndex === -1) {
      return;
    }

    this.state.nodes[nodeIndex] = {
      ...this.state.nodes[nodeIndex],
      stake: newStake
    };
  }

  /**
   * Resets the simulation to its initial state
   */
  reset(initialNodes: Node[]): void {
    // Create Genesis block
    const genesisBlock: Block = {
      id: "genesis",
      parentId: null,
      round: 0,
      height: 1,
      proposer: "",
      isFinalized: true
    };

    // Initialize each node's chain with Genesis block
    const nodes = initialNodes.map((node) => ({
      ...node,
      chain: [genesisBlock]
    }));

    // Reset state
    this.state = {
      nodes,
      globalBlocks: [genesisBlock],
      currentRound: 0
    };
  }

  /**
   * Prunes dead branches (orphaned blocks) that are old enough to be safely removed
   * Safety rules:
   * - Only removes blocks that are strictly below the finalized height (tip.height - finalityHeight - 1)
   * - Only removes blocks that are NOT part of the main chain
   * - Keeps all blocks at or above the finalized height (even if orphaned)
   * - Keeps all blocks in the main chain (permanent history)
   * - Pruning stops one level before finalized blocks to preserve their children
   */
  pruneDeadBranches(): void {
    // Step A: Find the "Finality Height"
    const tip = this.getLongestChainTip(this.state.globalBlocks);
    if (!tip) {
      return; // No blocks to prune
    }

    // Calculate the pruning cutoff: one level before the first finalized block
    // If finalityHeight = 6, and tip is at height 10:
    // - finalizedHeight = 10 - 6 = 4 (blocks at height 4 are finalized)
    // - pruningHeight = 4 - 1 = 3 (only prune blocks at height <= 3)
    // This ensures we keep blocks at height 4 (finalized) and their children at height 5+
    const finalizedHeight = tip.height - this.finalityHeight;
    const pruningHeight = finalizedHeight - 1;
    
    if (pruningHeight < 0) {
      return; // Chain is too short to prune
    }

    // Step B: Identify the Main Chain
    const mainChainIds = new Set<string>();
    const blockMap = new Map(this.state.globalBlocks.map((b) => [b.id, b]));

    let current: Block | undefined = tip;
    while (current) {
      mainChainIds.add(current.id);
      if (current.parentId === null) break;
      current = blockMap.get(current.parentId);
    }

    // Step 1: Initial Filter - Create potentialBlocks
    // Keep blocks if:
    // 1. block.height > pruningHeight (keep blocks at finalized height and above, including their children)
    // 2. OR mainChainIds.has(block.id) (part of permanent history)
    let potentialBlocks = this.state.globalBlocks.filter((block) => {
      return block.height > pruningHeight || mainChainIds.has(block.id);
    });

    // Step 2: Integrity Loop - Remove blocks whose parents don't exist
    // This ensures no floating blocks remain after pruning
    let previousCount = potentialBlocks.length + 1; // Initialize to trigger first loop
    while (potentialBlocks.length < previousCount) {
      previousCount = potentialBlocks.length;
      const validIds = new Set(potentialBlocks.map((b) => b.id));

      potentialBlocks = potentialBlocks.filter((block) => {
        // Keep Genesis block (no parent)
        if (block.parentId === null) {
          return true;
        }
        // Keep if parent exists in validIds
        return validIds.has(block.parentId);
      });
    }

    // Step 3: Update State
    this.state.globalBlocks = potentialBlocks;

    // Step 4: Also update nodes' chains with integrity check
    this.state.nodes = this.state.nodes.map((node) => {
      // Initial filter for node's chain
      let nodeChain = node.chain.filter((block) => {
        return block.height > pruningHeight || mainChainIds.has(block.id);
      });

      // Integrity loop for node's chain
      let previousChainCount = nodeChain.length + 1;
      while (nodeChain.length < previousChainCount) {
        previousChainCount = nodeChain.length;
        const validChainIds = new Set(nodeChain.map((b) => b.id));

        nodeChain = nodeChain.filter((block) => {
          if (block.parentId === null) {
            return true;
          }
          return validChainIds.has(block.parentId);
        });
      }

      return {
        ...node,
        chain: nodeChain
      };
    });
  }
}
