import { apiClient } from './client';
import type {
  CreateNodePayload,
  HttpMethod,
  OnErrorAction,
  RetryConfig,
  TimeUnit,
  WorkflowNode,
} from '../types/flow.types';

export interface UpdateNodePayload {
  name?: string;
  description?: string;
  onErrorAction?: OnErrorAction;
  overrideConfig?: {
    retry?: RetryConfig;
  };
  data?:
    | {
        endpoint: {
          name: string;
          description?: string;
          url: string;
          method: HttpMethod;
          headers?: Record<string, unknown>;
          body?: Record<string, unknown>;
          authConfig?: Record<string, unknown>;
        };
      }
    | {
        expression: Record<string, unknown>;
        label?: string;
      }
    | {
        rules: {
          id?: number;
          expression: Record<string, unknown>;
          label?: string;
        }[];
      }
    | {
        duration: number;
        unit: TimeUnit;
      };
}

export const nodesApi = {
  createNode: async (workflowId: number, payload: CreateNodePayload) => {
    const res = await apiClient.post<{ success: boolean; data: unknown }>(
      `/workflows/${workflowId}/nodes`,
      payload
    );
    return res.data.data;
  },

  getNode: async (workflowNodeId: number): Promise<WorkflowNode> => {
    const res = await apiClient.get<{ success: boolean; data: WorkflowNode }>(
      `/nodes/${workflowNodeId}`
    );
    return res.data.data;
  },

  updateNode: async (
    workflowNodeId: number,
    payload: UpdateNodePayload
  ): Promise<WorkflowNode> => {
    const res = await apiClient.put<{ success: boolean; data: WorkflowNode }>(
      `/nodes/${workflowNodeId}`,
      payload
    );
    return res.data.data;
  },

  updateNodeOverride: async (
    workflowNodeId: number,
    overrideConfig: { retry: RetryConfig }
  ): Promise<WorkflowNode> => {
    const res = await apiClient.put<{ success: boolean; data: WorkflowNode }>(
      `/nodes/${workflowNodeId}`,
      { overrideConfig }
    );
    return res.data.data;
  },

  updatePosition: async (
    workflowNodeId: number,
    position: { x: number; y: number }
  ): Promise<WorkflowNode> => {
    const res = await apiClient.patch<{ success: boolean; data: WorkflowNode }>(
      `/nodes/${workflowNodeId}/position`,
      position
    );
    return res.data.data;
  },

  setStartNode: async (workflowNodeId: number): Promise<WorkflowNode> => {
    const res = await apiClient.patch<{ success: boolean; data: WorkflowNode }>(
      `/nodes/${workflowNodeId}/start`
    );
    return res.data.data;
  },

  deleteNode: async (workflowNodeId: number): Promise<void> => {
    await apiClient.delete(`/nodes/${workflowNodeId}`);
  },
};
