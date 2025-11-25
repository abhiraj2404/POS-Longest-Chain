declare module "@dagrejs/graphlib" {
  export class Graph {
    setDefaultEdgeLabel(callback: () => any): void;
    setGraph(options: { rankdir?: "TB" | "BT" | "LR" | "RL"; nodesep?: number; ranksep?: number; [key: string]: any }): void;
    setNode(id: string, config: { width: number; height: number; [key: string]: any }): void;
    setEdge(source: string, target: string, config?: any): void;
    node(id: string): { x: number; y: number; width: number; height: number };
    edge(edge: { v: string; w: string }): any;
  }
}
