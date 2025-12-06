import type { Node } from "./types";

export const FINALITY_HEIGHT = 6;
export const NETWORK_LATENCY_CHANCE = 0.5;

export const initialNodes: Node[] = [
  { id: "nodeA", stake: 120, color: "#ef4444", chain: [] },
  { id: "nodeB", stake: 20, color: "#22c55e", chain: [] },
  { id: "nodeC", stake: 20, color: "#3b82f6", chain: [] },
  { id: "nodeD", stake: 20, color: "#f59e0b", chain: [] },
  { id: "nodeE", stake: 20, color: "#8b5cf6", chain: [] }
];

export const AUTO_PLAY_INTERVAL_MS = 3000;
export const SYNC_INTERVAL_ROUND = 5;
