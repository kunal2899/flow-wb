import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReactFlowProvider } from '@xyflow/react';
import { Play, CalendarClock, Activity, Loader2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { NodePalette } from '../components/canvas/NodePalette';
import { WorkflowCanvas } from '../components/canvas/WorkflowCanvas';
import { CreateNodeModal } from '../components/canvas/CreateNodeModal';
import { NodeInspector } from '../components/inspector/NodeInspector';
import { EdgeInspector } from '../components/inspector/EdgeInspector';
import { RunTriggerModal } from '../components/execution/RunTriggerModal';
import { ExecutionDrawer } from '../components/execution/ExecutionDrawer';
import { TriggersModal } from '../components/triggers/TriggersModal';
import { workflowsApi } from '../api/workflows.api';
import { nodesApi } from '../api/nodes.api';
import { connectionsApi } from '../api/connections.api';
import { triggersApi } from '../api/triggers.api';
import { executionsApi } from '../api/executions.api';
import { useStudioStore } from '../store/studioStore';
import type { CreateNodePayload, NodeType } from '../types/flow.types';

export function WorkflowStudioPage() {
  const { userWorkflowId: uwIdParam } = useParams();
  const userWorkflowId = Number(uwIdParam);
  const queryClient = useQueryClient();

  const {
    selectedNodeId,
    selectedEdgeId,
    activeExecutionId,
    executionDrawerOpen,
    triggersModalOpen,
    runModalOpen,
    setActiveExecutionId,
    setExecutionDrawerOpen,
    setTriggersModalOpen,
    setRunModalOpen,
    resetSelection,
  } = useStudioStore();

  const [pendingNode, setPendingNode] = useState<{
    type: NodeType;
    position: { x: number; y: number };
  } | null>(null);

  const { data: userWorkflow, isLoading: loadingUw } = useQuery({
    queryKey: ['user-workflow', userWorkflowId],
    queryFn: () => workflowsApi.getUserWorkflow(userWorkflowId),
    enabled: !!userWorkflowId,
  });

  const workflowId = userWorkflow?.workflow?.id ?? userWorkflow?.workflowId;

  const { data: graph, isLoading: loadingGraph } = useQuery({
    queryKey: ['workflow-graph', workflowId],
    queryFn: () => workflowsApi.getWorkflowGraph(workflowId!),
    enabled: !!workflowId,
  });

  const { data: triggers = [] } = useQuery({
    queryKey: ['workflow-triggers', userWorkflowId],
    queryFn: () => triggersApi.getTriggers(userWorkflowId),
    enabled: !!userWorkflowId,
  });

  // Fetch latest execution automatically so upstream variables are always available
  const { data: latestHistory } = useQuery({
    queryKey: ['latest-execution-history', userWorkflowId],
    queryFn: () => executionsApi.getHistory(userWorkflowId, { page: 1, limit: 1 }),
    enabled: !!userWorkflowId,
  });

  const resolvedExecutionId =
    activeExecutionId ?? latestHistory?.workflowExecutions?.[0]?.id ?? null;

  useEffect(() => {
    const scheduleTriggers = triggers.filter(
      (t) => t.type === 'schedule' && t.isActive && typeof t.config?.scheduleAt === 'string'
    );
    if (scheduleTriggers.length === 0) return;

    const latestExec = latestHistory?.workflowExecutions?.[0];
    if (
      latestExec?.triggerId &&
      scheduleTriggers.some((t) => t.id === latestExec.triggerId)
    ) {
      queryClient.invalidateQueries({ queryKey: ['workflow-triggers', userWorkflowId] });
      return;
    }
  }, [triggers, latestHistory, userWorkflowId, queryClient]);

  const { data: activeExecution } = useQuery({
    queryKey: ['execution-log', userWorkflowId, resolvedExecutionId],
    queryFn: () => executionsApi.getExecutionLog(userWorkflowId, resolvedExecutionId!, true),
    enabled: !!userWorkflowId && !!resolvedExecutionId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'queued' ||
        status === 'running' ||
        status === 'pending' ||
        status === 'paused'
        ? 1500
        : false;
    },
  });

  const createNodeMutation = useMutation({
    mutationFn: async ({
      payload,
      previousNodeId,
    }: {
      payload: CreateNodePayload;
      previousNodeId?: number | null;
    }) => {
      const created = (await nodesApi.createNode(workflowId!, payload)) as {
        workflowNode?: { id: number };
      };
      const newWorkflowNodeId = created?.workflowNode?.id;
      if (previousNodeId && newWorkflowNodeId) {
        const sourceWn = graph?.workflowNodes.find((n) => n.id === previousNodeId);
        let ruleId: number | undefined;
        if (sourceWn?.node.type === 'condition') {
          const fullSource = await nodesApi.getNode(previousNodeId);
          ruleId = fullSource.rules?.[0]?.id;
        }
        await connectionsApi.createConnection(workflowId!, {
          sourceNodeId: previousNodeId,
          destinationNodeId: newWorkflowNodeId,
          ...(ruleId ? { ruleId } : {}),
        });
      }
      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
      setPendingNode(null);
    },
  });

  const connectMutation = useMutation({
    mutationFn: async ({
      sourceNodeId,
      destinationNodeId,
      sourceHandle,
    }: {
      sourceNodeId: number;
      destinationNodeId: number;
      sourceHandle?: string | null;
    }) => {
      const sourceWn = graph?.workflowNodes.find((n) => n.id === sourceNodeId);
      let ruleId: number | null | undefined;
      if (sourceWn?.node.type === 'condition') {
        if (sourceHandle === 'default') {
          ruleId = null;
        } else if (sourceHandle?.startsWith('rule-')) {
          ruleId = Number(sourceHandle.replace('rule-', ''));
        } else {
          const fullSource = await nodesApi.getNode(sourceNodeId);
          ruleId = fullSource.rules?.[0]?.id ?? null;
        }
      }
      return connectionsApi.createConnection(workflowId!, {
        sourceNodeId,
        destinationNodeId,
        ...(ruleId !== undefined ? { ruleId } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
    },
  });

  const positionMutation = useMutation({
    mutationFn: ({ id, x, y }: { id: number; x: number; y: number }) =>
      nodesApi.updatePosition(id, { x, y }),
  });

  const runMutation = useMutation({
    mutationFn: (triggerPayload: Record<string, unknown>) =>
      triggersApi.startWorkflow(userWorkflowId, { triggerPayload }),
    onSuccess: async () => {
      setRunModalOpen(false);
      const history = await executionsApi.getHistory(userWorkflowId, {
        page: 1,
        limit: 5,
      });
      if (history.workflowExecutions[0]) {
        setActiveExecutionId(history.workflowExecutions[0].id);
      }
      queryClient.invalidateQueries({ queryKey: ['latest-execution-history', userWorkflowId] });
      queryClient.invalidateQueries({ queryKey: ['executions-history', userWorkflowId] });
    },
  });

  const handleRunOnceForContext = () => {
    runMutation.mutate({ source: 'studio-test-run' });
  };

  const selectedConnection = graph?.connections.find((c) => c.id === selectedEdgeId);
  const latestStatus =
    activeExecution?.status ?? latestHistory?.workflowExecutions?.[0]?.status;
  const isExecutionRunning =
    latestStatus === 'queued' ||
    latestStatus === 'running' ||
    latestStatus === 'pending' ||
    latestStatus === 'paused';

  useEffect(() => {
    if (isExecutionRunning && pendingNode) {
      setPendingNode(null);
    }
  }, [isExecutionRunning, pendingNode]);

  return (
    <AppShell
      title={userWorkflow?.workflow?.name || `Workflow #${userWorkflowId}`}
      headerRight={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTriggersModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <CalendarClock className="w-3.5 h-3.5 text-indigo-400" />
            Triggers
          </button>
          <button
            onClick={() => setExecutionDrawerOpen(!executionDrawerOpen)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              executionDrawerOpen
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Executions
          </button>
          <button
            onClick={() => setRunModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Execute
          </button>
        </div>
      }
    >
      <div className="flex-1 flex flex-col h-[calc(100vh-3.5rem)]">
        <div className="flex-1 flex min-h-0">
          <NodePalette
            disabled={isExecutionRunning}
            onQuickAdd={(type) => {
              if (isExecutionRunning) return;
              setPendingNode({
                type,
                position: {
                  x: 120 + (graph?.workflowNodes.length || 0) * 60,
                  y: 160 + ((graph?.workflowNodes.length || 0) % 3) * 80,
                },
              });
            }}
          />

          {loadingUw || loadingGraph || !graph ? (
            <div className="flex-1 flex items-center justify-center text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              Loading workflow canvas...
            </div>
          ) : (
            <ReactFlowProvider>
              <WorkflowCanvas
                graph={graph}
                triggers={triggers}
                nodeExecutions={activeExecution?.workflowNodeExecutions}
                isExecutionRunning={isExecutionRunning}
                isLocked={isExecutionRunning}
                onDropNewNode={(type, position) => {
                  if (!isExecutionRunning) setPendingNode({ type, position });
                }}
                onConnectNodes={(sourceNodeId, destinationNodeId, sourceHandle) =>
                  connectMutation.mutate({
                    sourceNodeId,
                    destinationNodeId,
                    sourceHandle,
                  })
                }
                onSaveNodePosition={(id, pos) =>
                  positionMutation.mutate({ id, x: pos.x, y: pos.y })
                }
                onTriggerNodeClick={() => setTriggersModalOpen(true)}
              />
            </ReactFlowProvider>
          )}

          {selectedNodeId && workflowId && (
            <NodeInspector
              workflowId={workflowId}
              workflowNodeId={selectedNodeId}
              graph={graph}
              latestExecution={activeExecution}
              isRunningTest={runMutation.isPending || isExecutionRunning}
              isLocked={isExecutionRunning}
              onRunOnce={handleRunOnceForContext}
              onClose={resetSelection}
            />
          )}

          {selectedConnection && workflowId && (
            <EdgeInspector
              workflowId={workflowId}
              connection={selectedConnection}
              isLocked={isExecutionRunning}
              onClose={resetSelection}
            />
          )}
        </div>

        {executionDrawerOpen && (
          <ExecutionDrawer
            userWorkflowId={userWorkflowId}
            activeExecution={activeExecution}
          />
        )}
      </div>

      {pendingNode && (
        <CreateNodeModal
          nodeType={pendingNode.type}
          position={pendingNode.position}
          graph={graph}
          latestExecution={activeExecution}
          isRunningTest={runMutation.isPending || isExecutionRunning}
          onRunOnce={handleRunOnceForContext}
          isSubmitting={createNodeMutation.isPending}
          onClose={() => setPendingNode(null)}
          onSubmit={(payload, previousNodeId) =>
            createNodeMutation.mutate({ payload, previousNodeId })
          }
        />
      )}

      {runModalOpen && (
        <RunTriggerModal
          isSubmitting={runMutation.isPending}
          onClose={() => setRunModalOpen(false)}
          onRun={(payload) => {
            setExecutionDrawerOpen(true);
            runMutation.mutate(payload);
          }}
        />
      )}

      {triggersModalOpen && (
        <TriggersModal
          userWorkflowId={userWorkflowId}
          onClose={() => setTriggersModalOpen(false)}
        />
      )}
    </AppShell>
  );
}
