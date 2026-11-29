import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';

export interface FlowEdgeData extends Record<string, unknown> {
  connectionId: number;
  ruleLabel?: string | null;
  ruleId?: number | null;
  isActive?: boolean;
}

export function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
  animated,
}: EdgeProps) {
  const edgeData = (data || {}) as FlowEdgeData;
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: selected ? '#818cf8' : animated ? '#6366f1' : '#475569',
          strokeWidth: selected ? 2.5 : 2,
          strokeDasharray: animated ? '5 5' : undefined,
        }}
      />
      {edgeData.ruleLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            }}
            className="nodrag nopan pointer-events-auto absolute px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/40 backdrop-blur-sm shadow"
          >
            {edgeData.ruleLabel}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
