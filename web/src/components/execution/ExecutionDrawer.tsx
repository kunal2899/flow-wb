import { useState, useEffect, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  StopCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { executionsApi } from '../../api/executions.api';
import { useStudioStore } from '../../store/studioStore';
import type { ExecutionStatus, WorkflowExecution } from '../../types/flow.types';

const ACTIVE_STATUSES: ExecutionStatus[] = ['queued', 'running', 'pending'];

function StatusPill({ status }: { status: ExecutionStatus }) {
  const isActive = ACTIVE_STATUSES.includes(status);
  const cls =
    status === 'completed'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : status === 'failed' || status === 'stopped'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : isActive
      ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
      : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize ${cls}`}>
      {isActive && <Loader2 className="w-3 h-3 animate-spin" />}
      {status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
      {status === 'failed' && <XCircle className="w-3 h-3" />}
      {status}
    </span>
  );
}

interface ExecutionDrawerProps {
  userWorkflowId: number;
  activeExecution?: WorkflowExecution;
}

export function ExecutionDrawer({
  userWorkflowId,
  activeExecution,
}: ExecutionDrawerProps) {
  const queryClient = useQueryClient();
  const {
    activeExecutionId,
    setActiveExecutionId,
    setExecutionDrawerOpen,
  } = useStudioStore();

  const { data: historyData, refetch } = useQuery({
    queryKey: ['executions-history', userWorkflowId],
    queryFn: () => executionsApi.getHistory(userWorkflowId, { page: 1, limit: 15 }),
    refetchInterval: 3000,
  });

  const stopMutation = useMutation({
    mutationFn: (executionId: number) =>
      executionsApi.stopExecution(userWorkflowId, executionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['executions-history', userWorkflowId] });
      if (activeExecutionId) {
        queryClient.invalidateQueries({
          queryKey: ['execution-log', userWorkflowId, activeExecutionId],
        });
      }
    },
  });

  const executions = historyData?.workflowExecutions || [];
  const isRunning =
    activeExecution && ACTIVE_STATUSES.includes(activeExecution.status);

  const DEFAULT_HEIGHT = 288;
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isResizing) return;
      const maxHeight = Math.floor(window.innerHeight * 0.78);
      const nextHeight = Math.min(
        maxHeight,
        Math.max(160, window.innerHeight - e.clientY)
      );
      setHeight(nextHeight);
      setIsExpanded(nextHeight >= maxHeight - 40);
    },
    [isResizing]
  );

  useEffect(() => {
    if (!isResizing) return;
    const stopResizing = () => setIsResizing(false);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopResizing);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [isResizing, handleMouseMove]);

  const toggleExpand = () => {
    if (isExpanded) {
      setHeight(DEFAULT_HEIGHT);
      setIsExpanded(false);
    } else {
      setHeight(Math.floor(window.innerHeight * 0.65));
      setIsExpanded(true);
    }
  };

  return (
    <div
      style={{ height: `${height}px` }}
      className="border-t border-slate-800/90 bg-slate-900/95 backdrop-blur-md flex flex-col shrink-0 z-20 relative"
    >
      <div
        onMouseDown={() => setIsResizing(true)}
        title="Drag to resize"
        className="h-1.5 w-full cursor-ns-resize hover:bg-indigo-500/40 active:bg-indigo-500/60 transition-colors shrink-0"
      />
      <div className="h-10 px-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Executions &amp; Live Logs
          </span>
          {activeExecution && <StatusPill status={activeExecution.status} />}
          {isRunning && activeExecution && (
            <button
              onClick={() => stopMutation.mutate(activeExecution.id)}
              disabled={stopMutation.isPending}
              className="px-2 py-0.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-medium inline-flex items-center gap-1"
            >
              <StopCircle className="w-3 h-3" />
              Stop Run
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleExpand}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            title={isExpanded ? 'Restore size' : 'Expand'}
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setExecutionDrawerOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Left: Execution History */}
        <div className="w-72 border-r border-slate-800 overflow-y-auto p-2 space-y-1">
          {executions.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 text-center">
              No executions yet. Click Run Workflow to start.
            </div>
          ) : (
            executions.map((ex) => (
              <button
                key={ex.id}
                onClick={() => setActiveExecutionId(ex.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                  activeExecutionId === ex.id
                    ? 'bg-indigo-500/10 border-indigo-500/40'
                    : 'bg-slate-950/50 border-slate-800/70 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Run #{ex.id}</span>
                  <StatusPill status={ex.status} />
                </div>
                {ex.startedAt && (
                  <div className="mt-1 text-[10px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(ex.startedAt).toLocaleTimeString()}
                  </div>
                )}
              </button>
            ))
          )}
        </div>

        {/* Right: Node-Level Logs */}
        <div className="flex-1 overflow-y-auto p-4">
          {!activeExecution ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              Select an execution run to inspect node-by-node logs.
            </div>
          ) : (
            <div className="space-y-3">
              {activeExecution.reason && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {activeExecution.reason}
                </div>
              )}
              {(activeExecution.workflowNodeExecutions || []).length === 0 ? (
                <div className="text-xs text-slate-400">
                  Waiting for worker node logs...
                </div>
              ) : (
                activeExecution.workflowNodeExecutions?.map((ne) => (
                  <div
                    key={ne.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white">
                          WorkflowNode #{ne.workflowNodeId}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          attempts: {ne.attempts}/{ne.maxAttempts}
                        </span>
                      </div>
                      <StatusPill status={ne.status} />
                    </div>

                    {ne.reason && (
                      <div className="text-[11px] text-rose-300 bg-rose-500/10 rounded-lg px-2.5 py-1.5">
                        {ne.reason}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div>
                        <div className="text-[10px] uppercase text-slate-500 mb-1">
                          Input
                        </div>
                        <pre className="text-[11px] font-mono text-slate-300 bg-slate-900 rounded-lg p-2 max-h-28 overflow-auto">
                          {JSON.stringify(ne.input ?? null, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-500 mb-1">
                          Output
                        </div>
                        <pre className="text-[11px] font-mono text-emerald-300/90 bg-slate-900 rounded-lg p-2 max-h-28 overflow-auto">
                          {JSON.stringify(ne.output ?? null, null, 2)}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
