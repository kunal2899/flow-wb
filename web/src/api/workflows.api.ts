import { apiClient } from './client';
import type {
  UserWorkflow,
  Workflow,
  WorkflowGraph,
  WorkflowStatus,
  WorkflowVisibility,
} from '../types/flow.types';

export const workflowsApi = {
  getAllUserWorkflows: async (): Promise<UserWorkflow[]> => {
    const res = await apiClient.get<{ success: boolean; data: UserWorkflow[] }>(
      '/user-workflows'
    );
    return res.data.data;
  },

  getUserWorkflow: async (userWorkflowId: number): Promise<UserWorkflow> => {
    const res = await apiClient.get<{ success: boolean; data: UserWorkflow }>(
      `/user-workflows/${userWorkflowId}`
    );
    return res.data.data;
  },

  createWorkflow: async (payload: {
    name: string;
    description?: string;
    visibility?: WorkflowVisibility;
  }): Promise<Workflow> => {
    const res = await apiClient.post<{ success: boolean; data: Workflow }>(
      '/workflows',
      payload
    );
    return res.data.data;
  },

  updateWorkflow: async (
    workflowId: number,
    payload: Partial<Pick<Workflow, 'name' | 'description' | 'visibility' | 'status'>>
  ): Promise<Workflow> => {
    const res = await apiClient.put<{ success: boolean; data: Workflow }>(
      `/workflows/${workflowId}`,
      payload
    );
    return res.data.data;
  },

  updateStatus: async (workflowId: number, status: WorkflowStatus): Promise<Workflow> => {
    const res = await apiClient.patch<{ success: boolean; data: Workflow }>(
      `/workflows/${workflowId}/status`,
      { status }
    );
    return res.data.data;
  },

  updateVisibility: async (
    workflowId: number,
    visibility: WorkflowVisibility
  ): Promise<Workflow> => {
    const res = await apiClient.patch<{ success: boolean; data: Workflow }>(
      `/workflows/${workflowId}/visibility`,
      { visibility }
    );
    return res.data.data;
  },

  deleteWorkflow: async (workflowId: number): Promise<void> => {
    await apiClient.delete(`/workflows/${workflowId}`);
  },

  getWorkflowGraph: async (workflowId: number): Promise<WorkflowGraph> => {
    const res = await apiClient.get<{ success: boolean; data: WorkflowGraph }>(
      `/workflows/${workflowId}/graph`
    );
    return res.data.data;
  },
};
