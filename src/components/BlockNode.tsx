import { Handle, Position } from "reactflow";

interface BlockNodeData {
  id: string;
  round: number;
  proposer: string;
  color: string;
}

interface BlockNodeProps {
  data: BlockNodeData;
}

export default function BlockNode({ data }: BlockNodeProps) {
  // Create a darker shade of the color for badges
  const darkenColor = (color: string, percent: number): string => {
    try {
      // Convert hex to RGB
      const hex = color.replace("#", "");
      if (hex.length !== 6) {
        // Fallback for invalid hex colors
        return "#1f2937"; // dark gray
      }

      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);

      // Darken by reducing RGB values
      const newR = Math.max(0, Math.floor(r * (1 - percent / 100)));
      const newG = Math.max(0, Math.floor(g * (1 - percent / 100)));
      const newB = Math.max(0, Math.floor(b * (1 - percent / 100)));

      // Convert back to hex
      return `#${newR.toString(16).padStart(2, "0")}${newG.toString(16).padStart(2, "0")}${newB.toString(16).padStart(2, "0")}`;
    } catch {
      // Fallback for any errors
      return "#1f2937"; // dark gray
    }
  };

  const badgeColor = darkenColor(data.color, 25);

  return (
    <div
      className="relative w-[150px] h-[80px] rounded-lg border-2 border-gray-800 flex items-center justify-center text-white font-bold text-sm shadow-lg"
      style={{ backgroundColor: data.color }}
    >
      {/* Left Handle (Target - Incoming) */}
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-gray-400" />

      {/* Right Handle (Source - Outgoing) */}
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-gray-400" />

      {/* Main Block ID */}
      <div className="text-center px-2">
        <span className="wrap-break-words">{data.id}</span>
      </div>

      {/* Top-Right Badge: Round */}
      <div
        className="absolute top-1 right-1 px-2 py-0.5 rounded-full text-xs font-semibold text-white shadow-sm"
        style={{ backgroundColor: badgeColor }}
      >
        R{data.round}
      </div>

      {/* Bottom-Left Badge: Proposer */}
      {data.proposer && (
        <div
          className="absolute bottom-1 left-1 px-2 py-0.5 rounded-full text-xs font-semibold text-white shadow-sm"
          style={{ backgroundColor: badgeColor }}
        >
          {data.proposer}
        </div>
      )}
    </div>
  );
}
