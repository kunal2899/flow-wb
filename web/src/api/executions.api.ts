import { apiClient } from './client';
import type { ExecutionStatus, WorkflowExecution } from '../types/flow.types';

export const executionsApi = {
  getHistory: async (
    userWorkflowId: number,
    params?: { page?: number; limit?: number; status?: ExecutionStatus[] }
  ): Promise<{ totalExecutionsCount: number; workflowExecutions: WorkflowExecution[] }> => {
    const res = await apiClient.get<{
      success: boolean;
      data: { totalExecutionsCount: number; workflowExecutions: WorkflowExecution[] };
    }>(`/user-workflows/${userWorkflowId}/executions`, { params });
    return res.data.data;
  },

  getExecutionLog: async (
    userWorkflowId: number,
    workflowExecutionId: number,
    includeNodeLevelLogs = true
  ): Promise<WorkflowExecution> => {
    const res = await apiClient.get<{ success: boolean; data: WorkflowExecution }>(
      `/user-workflows/${userWorkflowId}/executions/${workflowExecutionId}`,
      { params: { includeNodeLevelLogs: String(includeNodeLevelLogs) } }
    );
    return res.data.data;
  },

  stopExecution: async (
    userWorkflowId: number,
    workflowExecutionId: number
  ): Promise<void> => {
    await apiClient.post(
      `/user-workflows/${userWorkflowId}/executions/${workflowExecutionId}/stop`
    );
  },
};
