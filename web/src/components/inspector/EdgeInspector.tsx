import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Save, Trash2, X, Lock } from 'lucide-react';
import { connectionsApi } from '../../api/connections.api';
import { nodesApi } from '../../api/nodes.api';
import type { WorkflowNodeConnection } from '../../types/flow.types';

interface EdgeInspectorProps {
  workflowId: number;
  connection: WorkflowNodeConnection;
  isLocked?: boolean;
  onClose: () => void;
}

export function EdgeInspector({
  workflowId,
  connection,
  isLocked = false,
  onClose,
}: EdgeInspectorProps) {
  const queryClient = useQueryClient();
  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    connection.ruleId ? String(connection.ruleId) : ''
  );
  const [error, setError] = useState('');

  const { data: sourceNode } = useQuery({
    queryKey: ['workflow-node', connection.sourceNodeId],
    queryFn: () => nodesApi.getNode(connection.sourceNodeId),
  });

  const isConditionSource = sourceNode?.node.type === 'condition';
  const availableRules = sourceNode?.rules || [];

  const updateMutation = useMutation({
    mutationFn: () => {
      setError('');
      return connectionsApi.updateConnection(workflowId, connection.id, {
        sourceNodeId: connection.sourceNodeId,
        destinationNodeId: connection.destinationNodeId,
        ruleId: selectedRuleId ? Number(selectedRuleId) : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not update connection.';
      setError(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      setError('');
      return connectionsApi.deleteConnection(workflowId, connection.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
      onClose();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not disconnect edge.';
      setError(msg);
    },
  });

  return (
    <aside className="w-80 border-l border-slate-800/80 bg-slate-900/90 backdrop-blur-md flex flex-col shrink-0">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Connection #{connection.id}</h3>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {isLocked && (
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Workflow is running. Connection editing is locked until execution finishes.
            </span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1">
          <div className="text-slate-400">
            Source Node:{' '}
            <span className="text-white font-medium">
              {sourceNode?.node.name || `#${connection.sourceNodeId}`}
            </span>
          </div>
          <div className="text-slate-400">
            Target Node:{' '}
            <span className="text-white font-medium">#{connection.destinationNodeId}</span>
          </div>
          {connection.rule && (
            <div className="text-amber-300 pt-1">
              Rule: {connection.rule.label || `#${connection.rule.id}`}
            </div>
          )}
        </div>

        {isConditionSource && (
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <label className="block text-xs font-medium text-amber-300">
              Condition Branch Rule
            </label>
            <select
              disabled={isLocked}
              value={selectedRuleId}
              onChange={(e) => setSelectedRuleId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white disabled:opacity-50"
            >
              <option value="">Default (No Rule)</option>
              {availableRules.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.label || `Rule #${r.id}`}
                </option>
              ))}
            </select>
            <button
              onClick={() => updateMutation.mutate()}
              disabled={isLocked || updateMutation.isPending}
              className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              {updateMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Assign Rule to Edge
            </button>
          </div>
        )}

        <button
          onClick={() => deleteMutation.mutate()}
          disabled={isLocked || deleteMutation.isPending}
          className="w-full py-2 px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-rose-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Disconnect Edge
        </button>
      </div>
    </aside>
  );
}
