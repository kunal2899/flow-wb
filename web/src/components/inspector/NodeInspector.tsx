import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Trash2, Save, Loader2, ShieldAlert, Settings2, Activity, Play, Lock } from 'lucide-react';
import { nodesApi, type UpdateNodePayload } from '../../api/nodes.api';
import type {
  BackoffStrategy,
  HttpMethod,
  OnErrorAction,
  TimeUnit,
  WorkflowExecution,
  WorkflowGraph,
} from '../../types/flow.types';
import { buildContextSources } from '../../utils/contextVariables';
import { VariablePickerPanel } from '../variables/VariablePickerPanel';
import {
  MultiBranchConditionEditor,
  createBranchDraft,
  serializeBranchesToRules,
  type ConditionBranchDraft,
} from '../condition/MultiBranchConditionEditor';

interface NodeInspectorProps {
  workflowId: number;
  workflowNodeId: number;
  graph?: WorkflowGraph;
  latestExecution?: WorkflowExecution;
  isRunningTest?: boolean;
  isLocked?: boolean;
  onRunOnce: () => void;
  onClose: () => void;
}

type ActionFieldTarget = 'url' | 'headers' | 'body';

export function NodeInspector({
  workflowId,
  workflowNodeId,
  graph,
  latestExecution,
  isRunningTest = false,
  isLocked = false,
  onRunOnce,
  onClose,
}: NodeInspectorProps) {
  const queryClient = useQueryClient();
  const { data: node, isLoading } = useQuery({
    queryKey: ['workflow-node', workflowNodeId],
    queryFn: () => nodesApi.getNode(workflowNodeId),
  });

  const [activeTab, setActiveTab] = useState<'config' | 'io'>('config');

  // Shared metadata
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [onErrorAction, setOnErrorAction] = useState<OnErrorAction>('stop');

  // Action config
  const [url, setUrl] = useState('');
  const [method, setMethod] = useState<HttpMethod>('get');
  const [headersJson, setHeadersJson] = useState('{}');
  const [bodyJson, setBodyJson] = useState('{}');
  const [activeActionField, setActiveActionField] = useState<ActionFieldTarget>('url');

  // Condition multi-branch config
  const [branches, setBranches] = useState<ConditionBranchDraft[]>(() => [
    createBranchDraft(0),
  ]);
  const [activeConditionTarget, setActiveConditionTarget] = useState<{
    branchLocalId: string;
    rowId: string;
  } | null>(null);

  // Delay config
  const [duration, setDuration] = useState(5);
  const [unit, setUnit] = useState<TimeUnit>('seconds');

  // Retry override
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [backoffStrategy, setBackoffStrategy] =
    useState<BackoffStrategy>('exponential');
  const [baseDelayMs, setBaseDelayMs] = useState(1000);
  const [maxDelayMs, setMaxDelayMs] = useState(30000);
  const [jitter, setJitter] = useState(true);

  const [saveError, setSaveError] = useState('');
  const [startError, setStartError] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!node) return;
    setName(node.node.name);
    setDescription(node.node.description || '');
    setOnErrorAction(node.onErrorAction);

    const ep = node.actionNodeConfigs?.[0]?.userEndpoint;
    if (ep?.endpoint) {
      setUrl(ep.endpoint.url);
      setMethod(ep.endpoint.method);
      setHeadersJson(JSON.stringify(ep.headers ?? {}, null, 2));
      setBodyJson(JSON.stringify(ep.body ?? {}, null, 2));
    }

    if (node.node.type === 'condition') {
      const existingRules = node.rules || [];
      const mapped =
        existingRules.length > 0
          ? existingRules.map((r, i) => createBranchDraft(i, r))
          : [createBranchDraft(0)];
      setBranches(mapped);
      if (mapped[0]?.state.rows[0]) {
        setActiveConditionTarget({
          branchLocalId: mapped[0].localId,
          rowId: mapped[0].state.rows[0].id,
        });
      }
    }

    const delay = node.delayNodeConfigs?.[0];
    if (delay) {
      setDuration(delay.duration);
      setUnit(delay.unit);
    }

    const retry = node.overrideConfig?.retry;
    if (retry) {
      setMaxAttempts(retry.maxAttempts ?? 3);
      setBackoffStrategy(retry.backoffStrategy ?? 'exponential');
      setBaseDelayMs(retry.baseDelayMs ?? 1000);
      setMaxDelayMs(retry.maxDelayMs ?? 30000);
      setJitter(retry.jitter ?? true);
    }
  }, [node]);

  const updateMutation = useMutation({
    mutationFn: () => {
      setSaveError('');
      const payload: UpdateNodePayload = {
        name,
        description: description || undefined,
        onErrorAction,
        overrideConfig: {
          retry: { maxAttempts, backoffStrategy, baseDelayMs, maxDelayMs, jitter },
        },
      };

      if (node?.node.type === 'action') {
        const headers = headersJson.trim() ? JSON.parse(headersJson) : {};
        const body = bodyJson.trim() ? JSON.parse(bodyJson) : {};
        payload.data = {
          endpoint: {
            name: `${name} Endpoint`,
            url,
            method,
            headers,
            body,
          },
        };
      } else if (node?.node.type === 'condition') {
        payload.data = {
          rules: serializeBranchesToRules(branches),
        };
      } else if (node?.node.type === 'delay') {
        payload.data = {
          duration: Number(duration),
          unit,
        };
      }

      return nodesApi.updateNode(workflowNodeId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-node', workflowNodeId] });
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Failed to save node changes.';
      setSaveError(msg);
    },
  });

  const setStartMutation = useMutation({
    mutationFn: () => {
      setStartError('');
      return nodesApi.setStartNode(workflowNodeId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-node', workflowNodeId] });
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not set node as start node.';
      setStartError(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => nodesApi.deleteNode(workflowNodeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-graph', workflowId] });
      onClose();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not delete node.';
      setDeleteError(msg);
    },
  });

  const contextGroups = buildContextSources(graph, latestExecution, {
    targetWorkflowNodeId: workflowNodeId,
  });

  const nodeExec = latestExecution?.workflowNodeExecutions?.find(
    (ne) => ne.workflowNodeId === workflowNodeId
  );

  const handleInsertVariable = (text: string) => {
    if (node?.node.type === 'action') {
      if (activeActionField === 'url') setUrl((prev) => `${prev}${text}`);
      if (activeActionField === 'headers') setHeadersJson((prev) => `${prev}${text}`);
      if (activeActionField === 'body') setBodyJson((prev) => `${prev}${text}`);
    } else if (node?.node.type === 'condition') {
      const targetBranch =
        branches.find((b) => b.localId === activeConditionTarget?.branchLocalId) ||
        branches[0];
      if (!targetBranch) return;
      const targetRowId =
        activeConditionTarget?.rowId || targetBranch.state.rows[0]?.id;
      if (!targetRowId) return;
      const cleanPath = text.replace(/^{{|}}$/g, '').trim();
      setBranches((prev) =>
        prev.map((b) =>
          b.localId === targetBranch.localId
            ? {
                ...b,
                state: {
                  ...b.state,
                  rows: b.state.rows.map((r) =>
                    r.id === targetRowId ? { ...r, field: cleanPath } : r
                  ),
                },
              }
            : b
        )
      );
    }
  };

  const handleDropIntoActionField = (
    e: React.DragEvent,
    target: ActionFieldTarget
  ) => {
    e.preventDefault();
    const dropped =
      e.dataTransfer.getData('application/flowwb-var') ||
      e.dataTransfer.getData('text/plain');
    if (!dropped) return;
    if (target === 'url') setUrl((prev) => `${prev}${dropped}`);
    if (target === 'headers') setHeadersJson((prev) => `${prev}${dropped}`);
    if (target === 'body') setBodyJson((prev) => `${prev}${dropped}`);
  };

  const showSideVariables =
    node?.node.type === 'action' || node?.node.type === 'condition';

  return (
    <aside
      className={`${
        showSideVariables ? 'w-[660px] max-w-[58vw]' : 'w-80'
      } border-l border-slate-800/80 bg-slate-900/95 backdrop-blur-md flex flex-col shrink-0 overflow-hidden`}
    >
      <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-sm font-semibold text-white">Node Inspector</h3>
          {node && (
            <span className="text-[10px] uppercase tracking-wider text-slate-400">
              {node.node.type} Node #{node.id}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
            <button
              onClick={() => setActiveTab('config')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md inline-flex items-center gap-1 transition-colors ${
                activeTab === 'config'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Settings2 className="w-3 h-3" />
              Configure
            </button>
            <button
              onClick={() => setActiveTab('io')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md inline-flex items-center gap-1 transition-colors ${
                activeTab === 'io'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity className="w-3 h-3" />
              Last I/O
            </button>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading || !node ? (
        <div className="p-6 flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading node details...
        </div>
      ) : activeTab === 'io' ? (
        <div className="flex-1 p-4 overflow-y-auto space-y-4">
          {!nodeExec ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-800 text-center space-y-2">
              <p className="text-xs text-slate-400">
                No execution recorded for this node yet.
              </p>
              <button
                onClick={onRunOnce}
                disabled={isRunningTest}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                Run Workflow Once
              </button>
            </div>
          ) : (
            <>
              <div>
                <div className="text-[11px] font-semibold uppercase text-slate-400 mb-1">
                  Input (Previous Node Context)
                </div>
                <pre className="text-[11px] font-mono text-slate-200 bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-56 overflow-auto">
                  {JSON.stringify(nodeExec.input ?? null, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase text-emerald-400 mb-1">
                  Output (Available to downstream nodes as $.nodes.wn_{node.id}.data)
                </div>
                <pre className="text-[11px] font-mono text-emerald-300 bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-64 overflow-auto">
                  {JSON.stringify(nodeExec.output ?? null, null, 2)}
                </pre>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {showSideVariables && (
            <div className="w-64 border-r border-slate-800 p-3 shrink-0 overflow-hidden">
              <VariablePickerPanel
                groups={contextGroups}
                mode={node.node.type === 'condition' ? 'jsonpath' : 'template'}
                isRunningTest={isRunningTest}
                hasAnyExecution={Boolean(latestExecution)}
                onRunOnce={onRunOnce}
                onInsert={handleInsertVariable}
              />
            </div>
          )}

          <div className="p-4 space-y-4 flex-1 overflow-y-auto">
            {isLocked && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Workflow is currently running. Stop the execution or wait for completion to edit node configuration.
                </span>
              </div>
            )}
            {saveError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {saveError}
              </div>
            )}

            <fieldset disabled={isLocked} className="space-y-4 disabled:opacity-65">

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Description
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  On Error Action
                </label>
                <select
                  value={onErrorAction}
                  onChange={(e) => setOnErrorAction(e.target.value as OnErrorAction)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="stop">Stop Workflow</option>
                  <option value="continue">Continue</option>
                  <option value="retry">Retry</option>
                </select>
              </div>
            </div>

            {node.node.type === 'action' && (
              <div className="border-t border-slate-800 pt-3 space-y-2.5">
                <span className="text-xs font-semibold text-indigo-300 block">
                  Action HTTP Config
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as HttpMethod)}
                    className="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white uppercase"
                  >
                    <option value="get">GET</option>
                    <option value="post">POST</option>
                    <option value="put">PUT</option>
                    <option value="delete">DELETE</option>
                  </select>
                  <input
                    value={url}
                    onFocus={() => setActiveActionField('url')}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropIntoActionField(e, 'url')}
                    onChange={(e) => setUrl(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Headers (JSON)
                  </label>
                  <textarea
                    rows={3}
                    value={headersJson}
                    onFocus={() => setActiveActionField('headers')}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropIntoActionField(e, 'headers')}
                    onChange={(e) => setHeadersJson(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Body / Query Params (JSON)
                  </label>
                  <textarea
                    rows={4}
                    value={bodyJson}
                    onFocus={() => setActiveActionField('body')}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDropIntoActionField(e, 'body')}
                    onChange={(e) => setBodyJson(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-200"
                  />
                </div>
              </div>
            )}

            {node.node.type === 'condition' && (
              <div className="border-t border-slate-800 pt-3">
                <MultiBranchConditionEditor
                  branches={branches}
                  onChange={setBranches}
                  activeTarget={activeConditionTarget}
                  onFocusTarget={setActiveConditionTarget}
                />
              </div>
            )}

            {node.node.type === 'delay' && (
              <div className="border-t border-slate-800 pt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Duration
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as TimeUnit)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    <option value="milliseconds">Milliseconds</option>
                    <option value="seconds">Seconds</option>
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>
            )}

            <div className="border-t border-slate-800 pt-3 space-y-2.5">
              <div className="text-xs font-semibold text-slate-200">Retry Override</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Max Attempts
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Backoff
                  </label>
                  <select
                    value={backoffStrategy}
                    onChange={(e) =>
                      setBackoffStrategy(e.target.value as BackoffStrategy)
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    <option value="exponential">Exponential</option>
                    <option value="linear">Linear</option>
                    <option value="constant">Constant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Base Delay (ms)
                  </label>
                  <input
                    type="number"
                    value={baseDelayMs}
                    onChange={(e) => setBaseDelayMs(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Max Delay (ms)
                  </label>
                  <input
                    type="number"
                    value={maxDelayMs}
                    onChange={(e) => setMaxDelayMs(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jitter}
                  onChange={(e) => setJitter(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-950 text-indigo-600"
                />
                Enable Jitter
              </label>
            </div>

            <button
              onClick={() => updateMutation.mutate()}
              disabled={isLocked || updateMutation.isPending}
              className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              {updateMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Save Changes
            </button>
            </fieldset>

            <div className="border-t border-slate-800 pt-3 space-y-2">
              {startError && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">
                  {startError}
                </div>
              )}
              {deleteError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
                  {deleteError}
                </div>
              )}
              {node.isStart ? (
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
                  Current Start node (cannot be deleted; only Trigger connects to it).
                </div>
              ) : (
                <>
                  <button
                    onClick={() => setStartMutation.mutate()}
                    disabled={isLocked || setStartMutation.isPending}
                    className="w-full py-2 px-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {setStartMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    Set as Start Node
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate()}
                    disabled={isLocked || deleteMutation.isPending}
                    className="w-full py-2 px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-rose-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Node
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
