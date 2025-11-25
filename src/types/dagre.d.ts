declare module "@dagrejs/dagre" {
  interface NodeConfig {
    width: number;
    height: number;
    [key: string]: any;
  }

  interface EdgeConfig {
    [key: string]: any;
  }

  interface GraphOptions {
    rankdir?: "TB" | "BT" | "LR" | "RL";
    nodesep?: number;
    ranksep?: number;
    [key: string]: any;
  }

  class Graph {
    setDefaultEdgeLabel(callback: () => EdgeConfig): void;
    setGraph(options: GraphOptions): void;
    setNode(id: string, config: NodeConfig): void;
    setEdge(source: string, target: string, config?: EdgeConfig): void;
    node(id: string): { x: number; y: number; width: number; height: number };
    edge(edge: { v: string; w: string }): EdgeConfig;
  }

  export function layout(graph: Graph): void;

  export namespace graphlib {
    export { Graph };
  }
}
