import type { Block, Node, SimulationState } from '../types';

export class ConsensusEngine {
  private state: SimulationState;

  constructor(initialNodes: Node[]) {
    // Create Genesis block
    const genesisBlock: Block = {
      id: 'gen',
      parentId: null,
      round: 0,
      proposer: '',
      isFinalized: true,
    };

    // Initialize each node's chain with Genesis block
    const nodes = initialNodes.map((node) => ({
      ...node,
      chain: [genesisBlock],
    }));

    // Initialize state
    this.state = {
      nodes,
      globalBlocks: [genesisBlock],
      currentRound: 0,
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
   * Finds the block with the highest round number (the tip of the longest chain)
   */
  getLongestChainTip(blocks: Block[]): Block | null {
    if (blocks.length === 0) {
      return null;
    }

    // Find block with maximum round
    let tip = blocks[0];
    for (const block of blocks) {
      if (block.round > tip.round) {
        tip = block;
      }
    }

    return tip;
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
      throw new Error('No chain tip found - this should not happen');
    }

    // Create new block
    const newBlock: Block = {
      id: `block-${this.state.currentRound}-${leader.id}`,
      parentId: chainTip.id,
      round: this.state.currentRound,
      proposer: leader.id,
      isFinalized: false,
    };

    // Add to global blocks
    this.state.globalBlocks.push(newBlock);

    // Update leader's chain by adding the new block
    const leaderIndex = this.state.nodes.findIndex((n) => n.id === leader.id);
    if (leaderIndex !== -1) {
      this.state.nodes[leaderIndex] = {
        ...this.state.nodes[leaderIndex],
        chain: [...this.state.nodes[leaderIndex].chain, newBlock],
      };
    }

    return {
      block: newBlock,
      leaderId: leader.id,
    };
  }

  /**
   * Get the current simulation state
   */
  getState(): SimulationState {
    return {
      nodes: this.state.nodes.map((node) => ({ ...node })),
      globalBlocks: [...this.state.globalBlocks],
      currentRound: this.state.currentRound,
    };
  }

  /**
   * Get the current round number
   */
  getCurrentRound(): number {
    return this.state.currentRound;
  }
}

