import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  type Edge,
  type OnNodeDrag,
  useReactFlow,
  BackgroundVariant,
} from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import { LayoutGrid, Lock } from 'lucide-react';
import { FlowNodeCard, type FlowNodeData } from './CustomNodes/FlowNodeCard';
import { TriggerNodeCard, type TriggerNodeData } from './CustomNodes/TriggerNodeCard';
import { FlowEdge, type FlowEdgeData } from './CustomEdges/FlowEdge';
import { useStudioStore } from '../../store/studioStore';
import type {
  NodeType,
  UserWorkflowTrigger,
  WorkflowGraph,
  WorkflowNodeExecution,
} from '../../types/flow.types';

const nodeTypes = {
  flowNode: FlowNodeCard,
  triggerNode: TriggerNodeCard,
};
const edgeTypes = { flowEdge: FlowEdge };
const EMPTY_NODE_EXECUTIONS: WorkflowNodeExecution[] = [];
const EMPTY_TRIGGERS: UserWorkflowTrigger[] = [];
const VIRTUAL_TRIGGER_ID = 'virtual-trigger';
const VIRTUAL_TRIGGER_EDGE_ID = 'virtual-trigger-edge';
const TRIGGER_OFFSET = { x: -310, y: 0 };

type CanvasNode = Node<FlowNodeData | TriggerNodeData>;

function getAutoLayoutedPositions(
  nodes: CanvasNode[],
  edges: Edge<FlowEdgeData>[]
) {
  const realNodes = nodes.filter((n) => n.id !== VIRTUAL_TRIGGER_ID);
  const realEdges = edges.filter((e) => e.id !== VIRTUAL_TRIGGER_EDGE_ID);

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 110 });

  realNodes.forEach((n) => g.setNode(n.id, { width: 260, height: 140 }));
  realEdges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);

  return realNodes.map((n) => {
    const pos = g.node(n.id);
    return {
      ...n,
      position: { x: pos.x - 130, y: pos.y - 70 },
    };
  });
}

function buildVirtualTriggerNode(
  startPos: { x: number; y: number },
  triggers: UserWorkflowTrigger[]
): CanvasNode {
  return {
    id: VIRTUAL_TRIGGER_ID,
    type: 'triggerNode',
    draggable: false,
    selectable: false,
    position: {
      x: startPos.x + TRIGGER_OFFSET.x,
      y: startPos.y + TRIGGER_OFFSET.y,
    },
    data: { triggers },
  };
}

interface WorkflowCanvasProps {
  graph: WorkflowGraph;
  triggers?: UserWorkflowTrigger[];
  nodeExecutions?: WorkflowNodeExecution[];
  isExecutionRunning?: boolean;
  isLocked?: boolean;
  onDropNewNode: (type: NodeType, position: { x: number; y: number }) => void;
  onConnectNodes: (
    sourceNodeId: number,
    destinationNodeId: number,
    sourceHandle?: string | null
  ) => void;
  onSaveNodePosition: (workflowNodeId: number, pos: { x: number; y: number }) => void;
  onTriggerNodeClick?: () => void;
}

export function WorkflowCanvas({
  graph,
  triggers = EMPTY_TRIGGERS,
  nodeExecutions = EMPTY_NODE_EXECUTIONS,
  isExecutionRunning = false,
  isLocked = false,
  onDropNewNode,
  onConnectNodes,
  onSaveNodePosition,
  onTriggerNodeClick,
}: WorkflowCanvasProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const { setSelectedNodeId, setSelectedEdgeId, resetSelection } = useStudioStore();
  const prevNodeCountRef = useRef<number>(0);

  const execByNodeId = useMemo(() => {
    const map = new Map<number, WorkflowNodeExecution>();
    nodeExecutions.forEach((ne) => map.set(ne.workflowNodeId, ne));
    return map;
  }, [nodeExecutions]);

  const startWorkflowNode = useMemo(
    () => graph.workflowNodes.find((wn) => wn.isStart),
    [graph.workflowNodes]
  );

  const initialNodes = useMemo<CanvasNode[]>(() => {
    const realNodes: CanvasNode[] = graph.workflowNodes.map((wn, idx) => {
      const ne = execByNodeId.get(wn.id);
      return {
        id: String(wn.id),
        type: 'flowNode',
        position:
          wn.position && (wn.position.x !== 0 || wn.position.y !== 0)
            ? wn.position
            : { x: 320 + idx * 320, y: 180 },
        data: {
          workflowNodeId: wn.id,
          label: wn.node.name,
          description: wn.node.description,
          nodeType: wn.node.type,
          isStart: wn.isStart,
          onErrorAction: wn.onErrorAction,
          executionStatus: ne?.status,
          executionEndedAt: ne?.endedAt,
          isWorkflowActive: isExecutionRunning,
          rules: wn.rules,
          delayConfig: wn.delayNodeConfigs?.[0] ?? null,
        },
      };
    });

    const startFlowNode = realNodes.find(
      (n) => (n.data as FlowNodeData).isStart
    );
    if (!startFlowNode) return realNodes;

    return [buildVirtualTriggerNode(startFlowNode.position, triggers), ...realNodes];
  }, [graph.workflowNodes, execByNodeId, isExecutionRunning, triggers]);

  const initialEdges = useMemo<Edge<FlowEdgeData>[]>(() => {
    const condNodeIds = new Set(
      graph.workflowNodes
        .filter((wn) => wn.node.type === 'condition')
        .map((wn) => wn.id)
    );
    const realEdges: Edge<FlowEdgeData>[] = graph.connections.map((c) => ({
      id: String(c.id),
      source: String(c.sourceNodeId),
      sourceHandle: condNodeIds.has(c.sourceNodeId)
        ? c.ruleId
          ? `rule-${c.ruleId}`
          : 'default'
        : undefined,
      target: String(c.destinationNodeId),
      type: 'flowEdge',
      animated: isExecutionRunning,
      data: {
        connectionId: c.id,
        ruleId: c.ruleId,
        ruleLabel:
          c.rule?.label ??
          (c.ruleId
            ? `Rule #${c.ruleId}`
            : condNodeIds.has(c.sourceNodeId)
            ? 'Default (Else)'
            : null),
        isActive: c.isActive,
      },
    }));

    if (!startWorkflowNode) return realEdges;

    const triggerEdge: Edge<FlowEdgeData> = {
      id: VIRTUAL_TRIGGER_EDGE_ID,
      source: VIRTUAL_TRIGGER_ID,
      target: String(startWorkflowNode.id),
      type: 'flowEdge',
      selectable: false,
      focusable: false,
      animated: isExecutionRunning,
      data: {
        connectionId: 0,
      },
    };

    return [triggerEdge, ...realEdges];
  }, [graph.connections, graph.workflowNodes, startWorkflowNode, isExecutionRunning]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    if (
      prevNodeCountRef.current > 0 &&
      graph.workflowNodes.length > prevNodeCountRef.current
    ) {
      setTimeout(() => fitView({ padding: 0.3, duration: 200 }), 80);
    }
    prevNodeCountRef.current = graph.workflowNodes.length;
  }, [initialNodes, graph.workflowNodes.length, setNodes, fitView]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Keep the virtual Trigger node locked to a fixed gap next to the Start node as it drags
  const handleNodeDrag = useCallback<OnNodeDrag<CanvasNode>>(
    (_, draggedNode) => {
      if (!startWorkflowNode || draggedNode.id !== String(startWorkflowNode.id)) return;
      setNodes((nds) =>
        nds.map((n) =>
          n.id === VIRTUAL_TRIGGER_ID
            ? {
                ...n,
                position: {
                  x: draggedNode.position.x + TRIGGER_OFFSET.x,
                  y: draggedNode.position.y + TRIGGER_OFFSET.y,
                },
              }
            : n
        )
      );
    },
    [setNodes, startWorkflowNode]
  );

  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!connection.source || !connection.target) return false;
      if (connection.source === connection.target) return false;
      if (
        connection.source === VIRTUAL_TRIGGER_ID ||
        connection.target === VIRTUAL_TRIGGER_ID
      ) {
        return false;
      }
      const targetWn = graph.workflowNodes.find(
        (wn) => String(wn.id) === connection.target
      );
      if (targetWn?.isStart) return false;
      return true;
    },
    [graph.workflowNodes]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (isLocked) return;
      if (!isValidConnection(connection)) return;
      if (connection.source && connection.target) {
        onConnectNodes(
          Number(connection.source),
          Number(connection.target),
          connection.sourceHandle
        );
      }
    },
    [isLocked, isValidConnection, onConnectNodes]
  );

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = isLocked ? 'none' : 'move';
  }, [isLocked]);

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      if (isLocked) return;
      const type = event.dataTransfer.getData('application/flowwb-nodetype') as NodeType;
      if (!type) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      onDropNewNode(type, {
        x: Math.round(position.x),
        y: Math.round(position.y),
      });
    },
    [screenToFlowPosition, onDropNewNode]
  );

  const handleAutoLayout = () => {
    const layouted = getAutoLayoutedPositions(nodes, edges);
    layouted.forEach((n) => {
      onSaveNodePosition(Number(n.id), {
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
      });
    });
    const startFlowNode = layouted.find((n) => (n.data as FlowNodeData).isStart);
    if (startFlowNode) {
      setNodes([buildVirtualTriggerNode(startFlowNode.position, triggers), ...layouted]);
    } else {
      setNodes(layouted);
    }
  };

  return (
    <div
      ref={reactFlowWrapper}
      className="flex-1 relative min-w-0 min-h-[500px] self-stretch"
    >
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <button
          onClick={handleAutoLayout}
          className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 font-medium inline-flex items-center gap-1.5 shadow-lg backdrop-blur-sm transition-colors"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
          Auto-Layout
        </button>
        <span className="px-2.5 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
          {graph.workflowNodes.length} nodes · {graph.connections.length} edges
        </span>
        {isLocked && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-[11px] font-medium text-amber-300 backdrop-blur-sm">
            <Lock className="w-3 h-3" />
            Running — Config Locked
          </span>
        )}
      </div>

      <div className="absolute inset-0">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodesConnectable={!isLocked}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDrag={handleNodeDrag}
          isValidConnection={isValidConnection}
          onConnect={handleConnect}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onNodeClick={(_, node) => {
            if (node.id === VIRTUAL_TRIGGER_ID) {
              onTriggerNodeClick?.();
              return;
            }
            setSelectedNodeId(Number(node.id));
          }}
          onEdgeClick={(_, edge) => {
            if (edge.id === VIRTUAL_TRIGGER_EDGE_ID) return;
            setSelectedEdgeId(Number(edge.id));
          }}
          onPaneClick={() => resetSelection()}
          onNodeDragStop={(_, node) => {
            if (node.id === VIRTUAL_TRIGGER_ID) return;
            onSaveNodePosition(Number(node.id), {
              x: Math.round(node.position.x),
              y: Math.round(node.position.y),
            });
          }}
          fitView
          fitViewOptions={{ padding: 0.3 }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.2}
            color="#1e293b"
          />
          <Controls />
          <MiniMap
            nodeColor={(n) => {
              if (n.id === VIRTUAL_TRIGGER_ID) return '#10b981';
              const t = (n.data as FlowNodeData)?.nodeType;
              return t === 'condition' ? '#f59e0b' : t === 'delay' ? '#10b981' : '#6366f1';
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
