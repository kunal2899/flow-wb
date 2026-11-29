export type NodeType = 'action' | 'condition' | 'delay';
export type OnErrorAction = 'continue' | 'stop' | 'retry';
export type HttpMethod = 'get' | 'post' | 'put' | 'delete';
export type BackoffStrategy = 'exponential' | 'linear' | 'constant';
export type TimeUnit = 'milliseconds' | 'seconds' | 'minutes' | 'hours' | 'days';
export type WorkflowStatus = 'draft' | 'published' | 'archived';
export type WorkflowVisibility = 'public' | 'private';
export type UserWorkflowRole = 'owner' | 'viewer' | 'editor';
export type TriggerType = 'cron' | 'webhook' | 'schedule';
export type CronFrequency = 'daily' | 'weekly' | 'monthly' | 'custom';

export type ExecutionStatus =
  | 'queued'
  | 'running'
  | 'pending'
  | 'completed'
  | 'paused'
  | 'failed'
  | 'stopped'
  | 'cancelled';

export interface User {
  id: number;
  name?: string;
  username?: string;
  email: string;
}

export interface Workflow {
  id: number;
  name: string;
  description?: string;
  identifier: string;
  status: WorkflowStatus;
  visibility: WorkflowVisibility;
}

export interface UserWorkflow {
  id: number;
  userId: number;
  role: UserWorkflowRole;
  workflowId?: Workflow['id'];
  workflow: Workflow;
}

export interface RetryConfig {
  maxAttempts?: number;
  backoffStrategy?: BackoffStrategy;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitter?: boolean;
}

export interface NodeMeta {
  id: number;
  name: string;
  description?: string;
  type: NodeType;
}

export interface Endpoint {
  id: number;
  name: string;
  description?: string;
  url: string;
  method: HttpMethod;
}

export interface UserEndpoint {
  id: number;
  endpointId: number;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
  authConfig?: Record<string, unknown>;
  endpoint?: Endpoint;
}

export interface ActionNodeConfig {
  id: number;
  workflowNodeId: number;
  userEndpointId: number;
  userEndpoint?: UserEndpoint;
}

export interface DelayNodeConfig {
  id: number;
  workflowNodeId: number;
  duration: number;
  unit: TimeUnit;
}

export interface Rule {
  id: number;
  workflowNodeId: number;
  label?: string;
  expression: Record<string, unknown>;
}

export interface WorkflowNode {
  id: number;
  workflowId?: number;
  isStart: boolean;
  onErrorAction: OnErrorAction;
  overrideConfig?: {
    retry?: RetryConfig;
  } | null;
  position?: { x: number; y: number } | null;
  node: NodeMeta;
  actionNodeConfigs?: ActionNodeConfig[];
  delayNodeConfigs?: DelayNodeConfig[];
  rules?: Rule[];
}

export interface WorkflowNodeConnection {
  id: number;
  sourceNodeId: number;
  destinationNodeId: number;
  ruleId?: number | null;
  isActive?: boolean;
  rule?: Pick<Rule, 'id' | 'label' | 'expression'> | null;
}

export interface WorkflowGraph {
  workflowNodes: WorkflowNode[];
  connections: WorkflowNodeConnection[];
}

export interface CreateNodePayload {
  name: string;
  description?: string;
  type: NodeType;
  position?: { x: number; y: number };
  overrideConfig?: {
    retry?: RetryConfig;
  };
  data:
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
        overrides?: Record<string, unknown>;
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

export interface WorkflowNodeExecution {
  id: number;
  workflowExecutionId: number;
  workflowNodeId: number;
  status: ExecutionStatus;
  startedAt?: string;
  endedAt?: string;
  reason?: string;
  input?: unknown;
  output?: unknown;
  attempts: number;
  maxAttempts: number;
  backoffStrategy: BackoffStrategy;
}

export interface WorkflowExecution {
  id: number;
  triggerId?: number | null;
  userWorkflowId: number;
  status: ExecutionStatus;
  startedAt?: string;
  endedAt?: string;
  reason?: string;
  triggerPayload?: Record<string, unknown>;
  workflowNodeExecutions?: WorkflowNodeExecution[];
}

export interface UserWorkflowTrigger {
  id: number;
  userWorkflowId: number;
  name: string;
  description?: string;
  type: TriggerType;
  isActive: boolean;
  config?: Record<string, unknown>;
}
