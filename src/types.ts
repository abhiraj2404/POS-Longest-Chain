export interface Block {
  id: string;
  parentId: string | null;
  round: number;
  height: number;
  proposer: string;
  isFinalized: boolean;
}

export interface Node {
  id: string;
  stake: number;
  color: string;
  chain: Block[];
}

export interface SimulationState {
  nodes: Node[];
  globalBlocks: Block[];
  currentRound: number;
}
