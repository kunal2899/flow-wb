import { apiClient } from './client';
import type { TriggerType, UserWorkflowTrigger } from '../types/flow.types';

export const triggersApi = {
  startWorkflow: async (
    userWorkflowId: number,
    payload?: { triggerId?: number; triggerPayload?: Record<string, unknown> }
  ): Promise<{ success: boolean; message: string }> => {
    const res = await apiClient.post<{ success: boolean; message: string }>(
      `/user-workflows/${userWorkflowId}/start`,
      payload || {}
    );
    return res.data;
  },

  getTriggers: async (userWorkflowId: number): Promise<UserWorkflowTrigger[]> => {
    const res = await apiClient.get<{
      success: boolean;
      data: UserWorkflowTrigger[];
    }>(`/user-workflows/${userWorkflowId}/triggers`);
    return res.data.data;
  },

  addTrigger: async (
    userWorkflowId: number,
    payload: {
      name: string;
      description?: string;
      type: TriggerType;
      config?: Record<string, unknown>;
    }
  ): Promise<void> => {
    await apiClient.post(`/user-workflows/${userWorkflowId}/triggers`, payload);
  },

  toggleTrigger: async (triggerId: number): Promise<void> => {
    await apiClient.patch(`/user-workflow-triggers/${triggerId}/toggle`);
  },

  deleteTrigger: async (triggerId: number): Promise<void> => {
    await apiClient.delete(`/user-workflow-triggers/${triggerId}`);
  },
};
