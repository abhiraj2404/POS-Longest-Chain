import { useMemo, useEffect } from "react";
import ReactFlow, { type Node, type Edge, useNodesState, useEdgesState, Background, Controls, MiniMap, type NodeMouseHandler } from "reactflow";
import dagre from "dagre";
import "reactflow/dist/style.css";
import type { Block } from "../types";
import BlockNode from "./BlockNode";

interface BlockchainGraphProps {
  blocks: Block[];
  currentRound?: number;
  onBlockClick?: (blockId: string) => void;
  finalityHeight?: number;
}

const nodeWidth = 150;
const nodeHeight = 80;

/**
 * Finds the longest chain by tracing from the block with the highest height back to genesis
 * Uses round as a tie-breaker if multiple blocks have the same height
 * Returns the chain IDs and the maximum height (tip height)
 */
function findLongestChain(blocks: Block[]): { chainIds: Set<string>; maxHeight: number } {
  if (blocks.length === 0) return { chainIds: new Set(), maxHeight: 0 };

  // Find the block with the highest height, using round as tie-breaker
  let tip = blocks[0];
  for (const block of blocks) {
    if (block.height > tip.height) {
      tip = block;
    } else if (block.height === tip.height && block.round > tip.round) {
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

  return { chainIds: longestChainIds, maxHeight: tip.height };
}

/**
 * Determines the color of a node based on its state
 * Uses chain height (depth) instead of round number for finality visualization
 */
function getNodeColor(block: Block, longestChainIds: Set<string>, maxHeight: number, finalityHeight: number = 6): string {
  // Gold if finalized (more than finalityHeight blocks deep from tip) AND part of longest chain
  // Orphaned blocks should never look finalized
  // This ensures the last finalityHeight blocks are always Green
  if (maxHeight - block.height > finalityHeight && longestChainIds.has(block.id)) {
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
function getLayoutedElements(blocks: Block[], finalityHeight: number = 6) {
  if (blocks.length === 0) {
    return { nodes: [], edges: [] };
  }

  const { chainIds: longestChainIds, maxHeight } = findLongestChain(blocks);

  // Create React Flow nodes
  const nodes: Node[] = blocks.map((block) => {
    const color = getNodeColor(block, longestChainIds, maxHeight, finalityHeight);
    return {
      id: block.id,
      type: "blockNode",
      data: {
        id: block.id,
        round: block.round,
        proposer: block.proposer,
        color: color
      },
      position: { x: 0, y: 0 }, // Temporary position, will be updated by dagre
      draggable: false
    };
  });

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

  // Create dagre graph
  const dagreGraph = new dagre.graphlib.Graph();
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

  // Apply layout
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

export default function BlockchainGraph({ blocks, currentRound: _currentRound, onBlockClick, finalityHeight = 6 }: BlockchainGraphProps) {
  // Compute layouted nodes and edges
  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => getLayoutedElements(blocks, finalityHeight), [blocks, finalityHeight]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Update nodes and edges when blocks change
  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = getLayoutedElements(blocks, finalityHeight);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [blocks, finalityHeight, setNodes, setEdges]);

  // Define node types
  const nodeTypes = useMemo(
    () => ({
      blockNode: BlockNode
    }),
    []
  );

  // Handle node click
  const handleNodeClick: NodeMouseHandler = (_event, node) => {
    if (onBlockClick) {
      onBlockClick(node.id);
    }
  };

  return (
    <div className="w-full h-full" style={{ width: "100%", height: "100%" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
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
