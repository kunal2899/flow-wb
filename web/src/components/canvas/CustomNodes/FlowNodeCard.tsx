import { useEffect, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Zap,
  GitBranch,
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  PauseCircle,
  Timer,
} from 'lucide-react';
import type {
  DelayNodeConfig,
  ExecutionStatus,
  NodeType,
  OnErrorAction,
  Rule,
  TimeUnit,
} from '../../../types/flow.types';

export interface FlowNodeData extends Record<string, unknown> {
  workflowNodeId: number;
  label: string;
  description?: string;
  nodeType: NodeType;
  isStart: boolean;
  onErrorAction: OnErrorAction;
  executionStatus?: ExecutionStatus;
  executionEndedAt?: string;
  isWorkflowActive?: boolean;
  rules?: Pick<Rule, 'id' | 'label' | 'expression'>[];
  delayConfig?: Pick<DelayNodeConfig, 'id' | 'duration' | 'unit'> | null;
}

export function convertDelayToMs(duration: number, unit: TimeUnit): number {
  switch (unit) {
    case 'milliseconds':
      return duration;
    case 'seconds':
      return duration * 1000;
    case 'minutes':
      return duration * 60 * 1000;
    case 'hours':
      return duration * 60 * 60 * 1000;
    case 'days':
      return duration * 24 * 60 * 60 * 1000;
    default:
      return duration * 1000;
  }
}

export function formatRemainingTime(remainingMs: number): string {
  if (remainingMs <= 0) return '0s';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  if (minutes > 0) {
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${seconds}s`;
}

const TYPE_STYLES: Record<
  NodeType,
  {
    border: string;
    iconBg: string;
    badge: string;
    Icon: typeof Zap;
    title: string;
  }
> = {
  action: {
    border: 'border-indigo-500/40',
    iconBg: 'bg-indigo-500/15 text-indigo-400',
    badge: 'text-indigo-300 bg-indigo-500/10',
    Icon: Zap,
    title: 'Action',
  },
  condition: {
    border: 'border-amber-500/40',
    iconBg: 'bg-amber-500/15 text-amber-400',
    badge: 'text-amber-300 bg-amber-500/10',
    Icon: GitBranch,
    title: 'Condition',
  },
  delay: {
    border: 'border-emerald-500/40',
    iconBg: 'bg-emerald-500/15 text-emerald-400',
    badge: 'text-emerald-300 bg-emerald-500/10',
    Icon: Clock,
    title: 'Delay',
  },
};

function ExecutionStatusBadge({ status }: { status?: ExecutionStatus }) {
  if (!status) return null;
  switch (status) {
    case 'running':
    case 'queued':
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
          <Loader2 className="w-2.5 h-2.5 animate-spin" />
          {status}
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
          <CheckCircle2 className="w-2.5 h-2.5" />
          completed
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
          <XCircle className="w-2.5 h-2.5" />
          failed
        </span>
      );
    case 'paused':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
          <PauseCircle className="w-2.5 h-2.5" />
          paused
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-slate-700/60 text-slate-300">
          {status}
        </span>
      );
  }
}

export function FlowNodeCard({ data, selected }: NodeProps) {
  const nodeData = data as FlowNodeData;
  const style = TYPE_STYLES[nodeData.nodeType] || TYPE_STYLES.action;
  const Icon = style.Icon;

  const isDelay = nodeData.nodeType === 'delay';
  const totalDelayMs =
    isDelay && nodeData.delayConfig
      ? convertDelayToMs(nodeData.delayConfig.duration, nodeData.delayConfig.unit)
      : 0;
  const delayEndMs =
    isDelay &&
    nodeData.isWorkflowActive &&
    nodeData.executionStatus === 'completed' &&
    nodeData.executionEndedAt &&
    totalDelayMs > 0
      ? new Date(nodeData.executionEndedAt).getTime() + totalDelayMs
      : null;

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!delayEndMs || delayEndMs <= Date.now()) return;
    setNow(Date.now());
    const interval = window.setInterval(() => {
      const curr = Date.now();
      setNow(curr);
      if (curr >= delayEndMs) {
        window.clearInterval(interval);
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [delayEndMs]);

  const remainingMs = delayEndMs ? Math.max(0, delayEndMs - now) : 0;
  const isCountingDown = Boolean(delayEndMs && remainingMs > 0);
  const progressPct =
    isCountingDown && totalDelayMs > 0
      ? Math.min(100, Math.max(0, ((totalDelayMs - remainingMs) / totalDelayMs) * 100))
      : 0;

  const isRunning =
    nodeData.executionStatus === 'running' ||
    nodeData.executionStatus === 'queued' ||
    isCountingDown;

  const execRing = isCountingDown
    ? 'node-running-pulse border-emerald-400 ring-2 ring-emerald-500/40'
    : nodeData.executionStatus === 'completed'
    ? 'ring-2 ring-emerald-500/60 border-emerald-500'
    : nodeData.executionStatus === 'failed'
    ? 'ring-2 ring-rose-500/60 border-rose-500'
    : isRunning
    ? 'node-running-pulse border-indigo-400'
    : '';

  const isCondition = nodeData.nodeType === 'condition';
  const rules = nodeData.rules || [];

  return (
    <div
      className={`w-64 rounded-2xl bg-slate-900/95 border backdrop-blur-md shadow-xl transition-all ${
        selected
          ? 'border-indigo-400 ring-2 ring-indigo-500/40'
          : execRing || style.border
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={!nodeData.isStart}
        className={
          nodeData.isStart
            ? '!w-3 !h-3 !bg-emerald-500 !border-2 !border-emerald-200'
            : '!w-3 !h-3 !bg-slate-700 !border-2 !border-slate-300 hover:!bg-indigo-400 transition-colors'
        }
      />

      <div className="p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${style.iconBg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${style.badge}`}>
              {style.title}
            </span>
          </div>

          {nodeData.isStart && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              <Play className="w-2.5 h-2.5 fill-current" />
              Start
            </span>
          )}
        </div>

        <h4 className="text-sm font-semibold text-white truncate">{nodeData.label}</h4>
        {nodeData.description && (
          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
            {nodeData.description}
          </p>
        )}

        {isDelay && nodeData.delayConfig && (
          <div className="mt-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-emerald-300/90 inline-flex items-center gap-1 font-medium">
                <Timer className="w-3.5 h-3.5" />
                {isCountingDown
                  ? 'Waiting…'
                  : `Wait ${nodeData.delayConfig.duration} ${nodeData.delayConfig.unit}`}
              </span>
              {isCountingDown && (
                <span className="font-mono font-bold text-emerald-300">
                  {formatRemainingTime(remainingMs)}
                </span>
              )}
            </div>
            {isCountingDown && (
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        )}

        {isCondition && (
          <div className="mt-3 pt-2 border-t border-slate-800/80 space-y-1.5">
            {rules.map((r, idx) => (
              <div
                key={r.id}
                className="relative flex items-center justify-between px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200"
              >
                <span className="truncate pr-2">
                  {r.label || `Branch ${idx + 1}`}
                </span>
                <Handle
                  id={`rule-${r.id}`}
                  type="source"
                  position={Position.Right}
                  style={{ right: -19, top: '50%' }}
                  className="!w-3 !h-3 !bg-amber-400 !border-2 !border-amber-100 hover:!scale-125 transition-transform"
                />
              </div>
            ))}
            <div className="relative flex items-center justify-between px-2.5 py-1 rounded-lg bg-slate-800/60 border border-slate-700/70 text-[11px] text-slate-300">
              <span className="truncate pr-2">Default (Else)</span>
              <Handle
                id="default"
                type="source"
                position={Position.Right}
                style={{ right: -19, top: '50%' }}
                className="!w-3 !h-3 !bg-slate-400 !border-2 !border-slate-100 hover:!scale-125 transition-transform"
              />
            </div>
          </div>
        )}

        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between">
          <span className="text-[10px] text-slate-500">
            onError: <span className="text-slate-300">{nodeData.onErrorAction}</span>
          </span>
          {isCountingDown ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
              waiting
            </span>
          ) : (
            <ExecutionStatusBadge status={nodeData.executionStatus} />
          )}
        </div>
      </div>

      {!isCondition && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-3 !h-3 !bg-indigo-500 !border-2 !border-indigo-200 hover:!scale-125 transition-transform"
        />
      )}
    </div>
  );
}
