import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CalendarClock, Plus } from 'lucide-react';
import type { UserWorkflowTrigger } from '../../../types/flow.types';
import { formatTriggerSummary } from '../../../utils/triggerSummary';

export interface TriggerNodeData extends Record<string, unknown> {
  triggers?: UserWorkflowTrigger[];
}

export function TriggerNodeCard({ data }: NodeProps) {
  const { triggers = [] } = (data || {}) as TriggerNodeData;

  if (triggers.length === 0) {
    return (
      <div className="w-60 rounded-2xl border-2 border-dashed border-slate-700/90 bg-slate-900/40 hover:border-emerald-500/60 hover:bg-slate-900/70 p-4 cursor-pointer transition-all text-center">
        <div className="w-8 h-8 rounded-xl bg-slate-800/80 border border-slate-700 text-emerald-400 flex items-center justify-center mx-auto mb-2">
          <Plus className="w-4 h-4" />
        </div>
        <div className="text-xs font-semibold text-slate-200">Add Trigger</div>
        <div className="text-[11px] text-slate-400 mt-0.5">
          No trigger added yet. Click to add one.
        </div>

        <Handle
          type="source"
          position={Position.Right}
          isConnectable={false}
          className="!w-3 !h-3 !bg-slate-500 !border-2 !border-slate-200"
        />
      </div>
    );
  }

  return (
    <div className="w-64 rounded-2xl bg-gradient-to-br from-emerald-950/90 to-slate-900/95 border border-emerald-500/50 shadow-xl backdrop-blur-md p-3.5 cursor-pointer hover:border-emerald-400 transition-colors">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <CalendarClock className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300">
            Triggers
          </span>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700 text-slate-300">
          {triggers.length}
        </span>
      </div>

      <div className="space-y-1.5">
        {triggers.map((t) => (
          <div
            key={t.id}
            className="rounded-xl bg-slate-950/70 border border-slate-800/80 px-2.5 py-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white truncate">
                {t.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-medium shrink-0 ${
                  t.isActive ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    t.isActive ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
                {t.isActive ? 'Active' : 'Paused'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
              {formatTriggerSummary(t)}
            </div>
          </div>
        ))}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!w-3 !h-3 !bg-emerald-400 !border-2 !border-emerald-100"
      />
    </div>
  );
}
