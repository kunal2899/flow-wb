import { apiClient } from './client';
import type { WorkflowNodeConnection } from '../types/flow.types';

export const connectionsApi = {
  createConnection: async (
    workflowId: number,
    payload: { sourceNodeId: number; destinationNodeId: number; ruleId?: number | null }
  ): Promise<WorkflowNodeConnection> => {
    const res = await apiClient.post<{
      success: boolean;
      data: WorkflowNodeConnection;
    }>(`/workflows/${workflowId}/connections`, payload);
    return res.data.data;
  },

  updateConnection: async (
    workflowId: number,
    connectionId: number,
    payload: { sourceNodeId: number; destinationNodeId: number; ruleId?: number | null }
  ): Promise<WorkflowNodeConnection> => {
    const res = await apiClient.put<{
      success: boolean;
      data: WorkflowNodeConnection;
    }>(`/workflows/${workflowId}/connections/${connectionId}`, payload);
    return res.data.data;
  },

  updateStatus: async (
    workflowId: number,
    connectionId: number,
    isActive: boolean
  ): Promise<WorkflowNodeConnection> => {
    const res = await apiClient.patch<{
      success: boolean;
      data: WorkflowNodeConnection;
    }>(`/workflows/${workflowId}/connections/${connectionId}/status`, { isActive });
    return res.data.data;
  },

  deleteConnection: async (workflowId: number, connectionId: number): Promise<void> => {
    await apiClient.delete(`/workflows/${workflowId}/connections/${connectionId}`);
  },
};
