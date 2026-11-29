import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Sparkles,
  Trash2,
  ArrowUpRight,
  Globe,
  Lock,
  Loader2,
  Workflow as WorkflowIcon,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { workflowsApi } from '../api/workflows.api';
import { nodesApi } from '../api/nodes.api';
import { connectionsApi } from '../api/connections.api';
import type { UserWorkflow, WorkflowStatus, WorkflowVisibility } from '../types/flow.types';

const STATUS_BADGE: Record<WorkflowStatus, string> = {
  draft: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  published: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  archived: 'bg-slate-700/40 text-slate-400 border-slate-700',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<WorkflowVisibility>('private');
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState('');

  const { data: userWorkflows = [], isLoading } = useQuery({
    queryKey: ['user-workflows'],
    queryFn: workflowsApi.getAllUserWorkflows,
  });

  const createMutation = useMutation({
    mutationFn: workflowsApi.createWorkflow,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['user-workflows'] });
      setCreateOpen(false);
      setName('');
      setDescription('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: workflowsApi.deleteWorkflow,
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['user-workflows'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not delete workflow.';
      setActionError(msg);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: WorkflowStatus }) =>
      workflowsApi.updateStatus(id, status),
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['user-workflows'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Could not update workflow status.';
      setActionError(msg);
    },
  });

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const wf = await workflowsApi.createWorkflow({
        name: 'Demo: API Fetch → Condition → Delay → Notify',
        description: 'End-to-end sample workflow demonstrating Action, Condition, and Delay nodes.',
        visibility: 'private',
      });
      await workflowsApi.updateStatus(wf.id, 'published');

      const fetchRes = (await nodesApi.createNode(wf.id, {
        name: 'Fetch Sample Post',
        description: 'Calls JSONPlaceholder API',
        type: 'action',
        position: { x: 80, y: 180 },
        data: {
          endpoint: {
            name: 'JSONPlaceholder Post',
            url: 'https://jsonplaceholder.typicode.com/posts/1',
            method: 'get',
          },
        },
      })) as { workflowNode: { id: number } };

      const condRes = (await nodesApi.createNode(wf.id, {
        name: 'Check User ID == 1',
        description: 'Branches when fetched post belongs to userId 1',
        type: 'condition',
        position: { x: 400, y: 180 },
        data: {
          label: 'User ID == 1',
          expression: {
            '==': [{ var: `$.nodes.wn_${fetchRes.workflowNode.id}.data.userId` }, 1],
          },
        },
      })) as { id: number; workflowNode: { id: number } };

      const delayRes = (await nodesApi.createNode(wf.id, {
        name: 'Wait 3 Seconds',
        description: 'Short delay before follow-up action',
        type: 'delay',
        position: { x: 720, y: 120 },
        data: { duration: 3, unit: 'seconds' },
      })) as { workflowNode: { id: number } };

      const notifyRes = (await nodesApi.createNode(wf.id, {
        name: 'Fetch Comments',
        description: 'Follow-up HTTP action after delay',
        type: 'action',
        position: { x: 1020, y: 120 },
        data: {
          endpoint: {
            name: 'Post Comments',
            url: 'https://jsonplaceholder.typicode.com/posts/1/comments',
            method: 'get',
          },
        },
      })) as { workflowNode: { id: number } };

      await connectionsApi.createConnection(wf.id, {
        sourceNodeId: fetchRes.workflowNode.id,
        destinationNodeId: condRes.workflowNode.id,
      });
      await connectionsApi.createConnection(wf.id, {
        sourceNodeId: condRes.workflowNode.id,
        destinationNodeId: delayRes.workflowNode.id,
        ruleId: condRes.id,
      });
      await connectionsApi.createConnection(wf.id, {
        sourceNodeId: delayRes.workflowNode.id,
        destinationNodeId: notifyRes.workflowNode.id,
      });

      const list = await workflowsApi.getAllUserWorkflows();
      queryClient.setQueryData(['user-workflows'], list);
      const createdUw = list.find((u) => u.workflow.id === wf.id);
      if (createdUw) {
        navigate(`/workflows/${createdUw.id}`);
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Workflows</h1>
            <p className="text-sm text-slate-400 mt-1">
              Build, connect, and monitor your automated backend pipelines.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSeedDemo}
              disabled={seeding}
              className="px-4 py-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-sm font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {seeding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Seed Demo Workflow
            </button>
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Workflow
            </button>
          </div>
        </div>

        {actionError && (
          <div className="mb-6 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-2">
            <span>{actionError}</span>
            <button
              onClick={() => setActionError('')}
              className="text-amber-200 hover:text-white text-[11px] font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-24 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            Loading workflows...
          </div>
        ) : userWorkflows.length === 0 ? (
          <div className="border border-dashed border-slate-800 rounded-2xl p-12 text-center bg-slate-900/30">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 flex items-center justify-center mx-auto mb-4 text-indigo-400">
              <WorkflowIcon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">No workflows yet</h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
              Create a blank workflow to start dragging nodes, or seed a ready-to-run demo pipeline.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={handleSeedDemo}
                disabled={seeding}
                className="px-4 py-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-sm font-medium inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Seed Demo Workflow
              </button>
              <button
                onClick={() => setCreateOpen(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Blank Workflow
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {userWorkflows
              .filter((uw: UserWorkflow) => Boolean(uw.workflow))
              .map((uw: UserWorkflow) => (
              <div
                key={uw.id}
                onClick={() => navigate(`/workflows/${uw.id}`)}
                className="group cursor-pointer rounded-2xl border border-slate-800/80 bg-slate-900/60 hover:bg-slate-900 hover:border-indigo-500/40 p-5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span
                      className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border capitalize ${
                        STATUS_BADGE[uw.workflow.status]
                      }`}
                    >
                      {uw.workflow.status}
                    </span>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      {uw.workflow.visibility === 'public' ? (
                        <Globe className="w-3.5 h-3.5 text-sky-400" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span className="capitalize">{uw.role}</span>
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-white group-hover:text-indigo-300 transition-colors line-clamp-1">
                    {uw.workflow.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 min-h-[32px]">
                    {uw.workflow.description || 'No description provided.'}
                  </p>
                </div>

                <div
                  className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    value={uw.workflow.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        id: uw.workflow.id,
                        status: e.target.value as WorkflowStatus,
                      })
                    }
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => deleteMutation.mutate(uw.workflow.id)}
                      title="Delete workflow"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => navigate(`/workflows/${uw.id}`)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white text-xs font-medium inline-flex items-center gap-1 transition-colors"
                    >
                      Studio
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <h2 className="text-lg font-semibold text-white mb-4">Create New Workflow</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({ name, description: description || undefined, visibility });
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Workflow Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Order Sync Pipeline"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What does this workflow automate?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as WorkflowVisibility)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center gap-2"
                >
                  {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
