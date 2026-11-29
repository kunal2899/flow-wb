import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type {
  CreateNodePayload,
  HttpMethod,
  NodeType,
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

interface CreateNodeModalProps {
  nodeType: NodeType;
  position: { x: number; y: number };
  graph?: WorkflowGraph;
  latestExecution?: WorkflowExecution;
  isRunningTest?: boolean;
  onRunOnce: () => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateNodePayload, previousNodeId?: number | null) => void;
}

type ActionFieldTarget = 'url' | 'headers' | 'body';

export function CreateNodeModal({
  nodeType,
  position,
  graph,
  latestExecution,
  isRunningTest = false,
  onRunOnce,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateNodeModalProps) {
  const existingNodes = graph?.workflowNodes || [];
  const defaultPrevId =
    existingNodes.length > 0 ? existingNodes[existingNodes.length - 1].id : null;

  const [previousNodeId, setPreviousNodeId] = useState<number | null>(defaultPrevId);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  // Action fields
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/posts/1');
  const [method, setMethod] = useState<HttpMethod>('get');
  const [headersJson, setHeadersJson] = useState('{}');
  const [bodyJson, setBodyJson] = useState('{}');
  const [activeActionField, setActiveActionField] = useState<ActionFieldTarget>('url');

  // Condition multi-branch fields
  const [branches, setBranches] = useState<ConditionBranchDraft[]>(() => [
    createBranchDraft(0),
  ]);
  const [activeConditionTarget, setActiveConditionTarget] = useState<{
    branchLocalId: string;
    rowId: string;
  } | null>(() => {
    const b = createBranchDraft(0);
    return b.state.rows[0]
      ? { branchLocalId: b.localId, rowId: b.state.rows[0].id }
      : null;
  });

  // Delay fields
  const [duration, setDuration] = useState(5);
  const [unit, setUnit] = useState<TimeUnit>('seconds');

  const [jsonError, setJsonError] = useState('');

  const contextGroups = buildContextSources(graph, latestExecution, {
    previousNodeId,
  });

  const handleInsertVariable = (text: string) => {
    if (nodeType === 'action') {
      if (activeActionField === 'url') {
        setUrl((prev) => `${prev}${text}`);
      } else if (activeActionField === 'headers') {
        setHeadersJson((prev) => `${prev}${text}`);
      } else {
        setBodyJson((prev) => `${prev}${text}`);
      }
    } else if (nodeType === 'condition') {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError('');

    try {
      let data: CreateNodePayload['data'];
      if (nodeType === 'action') {
        const headers = headersJson.trim() ? JSON.parse(headersJson) : {};
        const body = bodyJson.trim() ? JSON.parse(bodyJson) : {};
        data = {
          endpoint: {
            name: `${name} Endpoint`,
            url,
            method,
            ...(Object.keys(headers).length ? { headers } : {}),
            ...(Object.keys(body).length ? { body } : {}),
          },
        };
      } else if (nodeType === 'condition') {
        data = {
          rules: serializeBranchesToRules(branches),
        };
      } else {
        data = {
          duration: Number(duration),
          unit,
        };
      }

      onSubmit(
        {
          name,
          description: description || undefined,
          type: nodeType,
          position,
          data,
        },
        previousNodeId
      );
    } catch {
      setJsonError('Please ensure Headers and Body contain valid JSON.');
    }
  };

  const showVariablesPanel = nodeType === 'action' || nodeType === 'condition';

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`w-full ${
          showVariablesPanel ? 'max-w-4xl' : 'max-w-lg'
        } rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white capitalize">
              Add {nodeType} Node
            </h2>
            {showVariablesPanel && (
              <p className="text-xs text-slate-400">
                Select a previous node to load its upstream output variables, then click or drag into fields.
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {showVariablesPanel && (
            <div className="w-72 border-r border-slate-800 p-4 shrink-0 overflow-hidden">
              <VariablePickerPanel
                groups={contextGroups}
                mode={nodeType === 'condition' ? 'jsonpath' : 'template'}
                isRunningTest={isRunningTest}
                hasAnyExecution={Boolean(latestExecution)}
                onRunOnce={onRunOnce}
                onInsert={handleInsertVariable}
              />
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex-1 p-6 space-y-4 overflow-y-auto"
          >
            {jsonError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {jsonError}
              </div>
            )}

            {existingNodes.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-indigo-300 mb-1">
                  Connect From (Previous Node)
                </label>
                <select
                  value={previousNodeId ?? ''}
                  onChange={(e) =>
                    setPreviousNodeId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">None (Standalone / Connect later)</option>
                  {existingNodes.map((wn) => (
                    <option key={wn.id} value={wn.id}>
                      #{wn.id} — {wn.node.name} ({wn.node.type})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Node Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`My ${nodeType} step`}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Description
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {nodeType === 'action' && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Method
                    </label>
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value as HttpMethod)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white uppercase focus:outline-none focus:border-indigo-500"
                    >
                      <option value="get">GET</option>
                      <option value="post">POST</option>
                      <option value="put">PUT</option>
                      <option value="delete">DELETE</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Endpoint URL
                    </label>
                    <input
                      required
                      value={url}
                      onFocus={() => setActiveActionField('url')}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropIntoActionField(e, 'url')}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://api.example.com/users/{{$.nodes.wn_1.data.id}}"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Headers (JSON)
                    </label>
                    <textarea
                      rows={4}
                      value={headersJson}
                      onFocus={() => setActiveActionField('headers')}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropIntoActionField(e, 'headers')}
                      onChange={(e) => setHeadersJson(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Body / Query Params (JSON)
                    </label>
                    <textarea
                      rows={4}
                      value={bodyJson}
                      onFocus={() => setActiveActionField('body')}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropIntoActionField(e, 'body')}
                      onChange={(e) => setBodyJson(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </>
            )}

            {nodeType === 'condition' && (
              <MultiBranchConditionEditor
                branches={branches}
                onChange={setBranches}
                activeTarget={activeConditionTarget}
                onFocusTarget={setActiveConditionTarget}
              />
            )}

            {nodeType === 'delay' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Duration
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as TimeUnit)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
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

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Node
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
