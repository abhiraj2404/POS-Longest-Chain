import { useMemo, useEffect } from "react";
import ReactFlow, { type Node, type Edge, useNodesState, useEdgesState, Background, Controls, MiniMap } from "reactflow";
import dagre from "@dagrejs/dagre";
import { Graph } from "@dagrejs/graphlib";
import "reactflow/dist/style.css";
import type { Block } from "../types";

interface BlockchainGraphProps {
  blocks: Block[];
  currentRound?: number;
}

const nodeWidth = 150;
const nodeHeight = 80;

/**
 * Finds the longest chain by tracing from the highest round block back to genesis
 */
function findLongestChain(blocks: Block[]): Set<string> {
  if (blocks.length === 0) return new Set();

  // Find the block with the highest round
  let tip = blocks[0];
  for (const block of blocks) {
    if (block.round > tip.round) {
      tip = block;
    }
  }

  // Trace back to genesis through parentId links
  const longestChainIds = new Set<string>();
  const blockMap = new Map(blocks.map((b) => [b.id, b]));

  let current: Block | undefined = tip;
  while (current) {
    longestChainIds.add(current.id);
    if (current.parentId === null) break;
    current = blockMap.get(current.parentId);
  }

  return longestChainIds;
}

/**
 * Determines the color of a node based on its state
 */
function getNodeColor(block: Block, longestChainIds: Set<string>, currentRound: number): string {
  // Gold if finalized (round < currentRound - 6)
  if (block.round < currentRound - 6) {
    return "#FFD700"; // Gold
  }

  // Green if part of longest chain
  if (longestChainIds.has(block.id)) {
    return "#22c55e"; // Green
  }

  // Red if orphaned
  return "#ef4444"; // Red
}

/**
 * Converts blocks to React Flow nodes and edges, then applies dagre layout
 */
function getLayoutedElements(blocks: Block[], currentRound: number) {
  if (blocks.length === 0) {
    return { nodes: [], edges: [] };
  }

  const longestChainIds = findLongestChain(blocks);

  // Create React Flow nodes (positions will be set by dagre layout)
  const nodes: Node[] = blocks.map((block) => ({
    id: block.id,
    data: {
      label: `Block ${block.id}\nRound ${block.round}`
    },
    position: { x: 0, y: 0 }, // Temporary position, will be updated by dagre
    style: {
      background: getNodeColor(block, longestChainIds, currentRound),
      color: "#fff",
      border: "2px solid #222",
      borderRadius: "8px",
      fontWeight: "bold",
      fontSize: "12px",
      textAlign: "center",
      whiteSpace: "pre-line",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth: nodeWidth,
      minHeight: nodeHeight
    },
    draggable: false
  }));

  // Create React Flow edges
  const edges: Edge[] = blocks
    .filter((block) => block.parentId !== null)
    .map((block) => ({
      id: `e${block.parentId}-${block.id}`,
      source: block.parentId!,
      target: block.id,
      type: "smoothstep",
      animated: false,
      style: { stroke: "#64748b", strokeWidth: 2 }
    }));

  // Create dagre graph using Graph directly from graphlib
  const dagreGraph = new Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: "LR", nodesep: 50, ranksep: 100 });

  // Add nodes to dagre graph
  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  // Add edges to dagre graph
  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  // Apply layout using dagre
  dagre.layout(dagreGraph);

  // Update node positions based on dagre layout
  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPosition.x - nodeWidth / 2,
        y: nodeWithPosition.y - nodeHeight / 2
      }
    };
  });

  return { nodes: layoutedNodes, edges };
}

export default function BlockchainGraph({ blocks, currentRound }: BlockchainGraphProps) {
  // Calculate current round from blocks if not provided
  const calculatedCurrentRound = useMemo(() => {
    if (currentRound !== undefined) return currentRound;
    if (blocks.length === 0) return 0;
    return Math.max(...blocks.map((b) => b.round));
  }, [blocks, currentRound]);

  // Compute layouted nodes and edges
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => getLayoutedElements(blocks, calculatedCurrentRound),
    [blocks, calculatedCurrentRound]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Update nodes and edges when blocks change
  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = getLayoutedElements(blocks, calculatedCurrentRound);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [blocks, calculatedCurrentRound, setNodes, setEdges]);

  return (
    <div className="w-full h-full" style={{ width: "100%", height: "100%" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={true}
        panOnDrag={true}
        zoomOnScroll={true}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}
