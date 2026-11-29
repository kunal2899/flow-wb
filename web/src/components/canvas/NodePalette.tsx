import { Zap, GitBranch, Clock, GripVertical, Lock } from 'lucide-react';
import type { NodeType } from '../../types/flow.types';

const PALETTE_ITEMS: {
  type: NodeType;
  label: string;
  subtitle: string;
  accent: string;
  Icon: typeof Zap;
}[] = [
  {
    type: 'action',
    label: 'Action Node',
    subtitle: 'HTTP API request (GET/POST/PUT/DELETE)',
    accent: 'border-indigo-500/30 hover:border-indigo-400/70 bg-indigo-500/5',
    Icon: Zap,
  },
  {
    type: 'condition',
    label: 'Condition Node',
    subtitle: 'JSON-Logic rule branching',
    accent: 'border-amber-500/30 hover:border-amber-400/70 bg-amber-500/5',
    Icon: GitBranch,
  },
  {
    type: 'delay',
    label: 'Delay Node',
    subtitle: 'Pause execution for a duration',
    accent: 'border-emerald-500/30 hover:border-emerald-400/70 bg-emerald-500/5',
    Icon: Clock,
  },
];

interface NodePaletteProps {
  disabled?: boolean;
  onQuickAdd: (type: NodeType) => void;
}

export function NodePalette({ disabled = false, onQuickAdd }: NodePaletteProps) {
  const onDragStart = (event: React.DragEvent, nodeType: NodeType) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData('application/flowwb-nodetype', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="w-64 border-r border-slate-800/80 bg-slate-900/50 p-4 flex flex-col gap-4 shrink-0">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Node Palette
          </h3>
          {disabled && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Lock className="w-2.5 h-2.5" />
              Locked
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-500 mt-1">
          {disabled
            ? 'Editing is disabled while a run is in progress.'
            : 'Drag onto the canvas or click to add.'}
        </p>
      </div>

      <div className="space-y-2.5">
        {PALETTE_ITEMS.map(({ type, label, subtitle, accent, Icon }) => (
          <div
            key={type}
            draggable={!disabled}
            onDragStart={(e) => onDragStart(e, type)}
            onClick={() => {
              if (!disabled) onQuickAdd(type);
            }}
            className={`rounded-xl border p-3 transition-all flex items-start gap-2.5 ${
              disabled
                ? 'border-slate-800 bg-slate-900/40 opacity-50 cursor-not-allowed'
                : `cursor-grab active:cursor-grabbing ${accent}`
            }`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0 text-slate-200" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-100">{label}</div>
              <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                {subtitle}
              </div>
            </div>
            <GripVertical className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5" />
          </div>
        ))}
      </div>

      <div className="mt-auto rounded-xl bg-slate-950/70 border border-slate-800/80 p-3 text-[11px] text-slate-400 space-y-1.5">
        <div className="font-semibold text-slate-300">Quick Tips</div>
        <p>• Drag from a node&apos;s right dot to another node&apos;s left dot to connect.</p>
        <p>• First created node is automatically marked as <span className="text-emerald-400">Start</span>.</p>
      </div>
    </aside>
  );
}
