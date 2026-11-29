import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Play,
  Loader2,
  Database,
  GripVertical,
} from 'lucide-react';
import type { ContextSourceGroup, ContextVariable } from '../../utils/contextVariables';

interface VariablePickerPanelProps {
  groups: ContextSourceGroup[];
  mode: 'template' | 'jsonpath';
  isRunningTest?: boolean;
  hasAnyExecution: boolean;
  onRunOnce: () => void;
  onInsert: (value: string, variable: ContextVariable) => void;
}

export function VariablePickerPanel({
  groups,
  mode,
  isRunningTest = false,
  hasAnyExecution,
  onRunOnce,
  onInsert,
}: VariablePickerPanelProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const hasVariables = groups.some((g) => g.variables.length > 0);

  const handleSelect = (v: ContextVariable) => {
    const text = mode === 'template' ? v.template : v.jsonPath;
    onInsert(text, v);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedPath(v.jsonPath);
    setTimeout(() => setCopiedPath(null), 1200);
  };

  return (
    <div className="flex flex-col h-full bg-slate-950/70 border border-slate-800 rounded-xl overflow-hidden">
      <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <Database className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-200 truncate">
            Input Variables
          </span>
        </div>
        <button
          type="button"
          onClick={onRunOnce}
          disabled={isRunningTest}
          className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 shrink-0 transition-colors disabled:opacity-50"
          title="Run workflow once to populate live outputs from previous nodes"
        >
          {isRunningTest ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          {hasAnyExecution ? 'Re-run' : 'Run Once'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {!hasVariables && (
          <div className="p-3 rounded-xl border border-dashed border-slate-800 bg-slate-900/40 text-center space-y-2">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {hasAnyExecution
                ? 'No upstream output fields found yet. Run the workflow once after connecting upstream nodes.'
                : 'Run the workflow once so previous node outputs become clickable & draggable variables here.'}
            </p>
            <button
              type="button"
              onClick={onRunOnce}
              disabled={isRunningTest}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {isRunningTest ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              Run Workflow Once
            </button>
          </div>
        )}

        {groups.map((group) => {
          const isClosed = !!collapsed[group.sourceId];
          return (
            <div
              key={group.sourceId}
              className="rounded-lg border border-slate-800/80 bg-slate-900/40 overflow-hidden"
            >
              <button
                type="button"
                onClick={() =>
                  setCollapsed((prev) => ({
                    ...prev,
                    [group.sourceId]: !prev[group.sourceId],
                  }))
                }
                className="w-full px-2.5 py-2 flex items-center justify-between text-left hover:bg-slate-800/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-200 truncate">
                    {group.title}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">
                    {group.subtitle}
                  </div>
                </div>
                {isClosed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>

              {!isClosed && (
                <div className="px-2 pb-2 space-y-1">
                  {group.variables.length === 0 ? (
                    <div className="text-[10px] text-slate-500 px-1.5 py-1">
                      No output captured yet.
                    </div>
                  ) : (
                    group.variables.map((v) => {
                      const insertText = mode === 'template' ? v.template : v.jsonPath;
                      const isCopied = copiedPath === v.jsonPath;
                      return (
                        <button
                          key={v.jsonPath}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', insertText);
                            e.dataTransfer.setData('application/flowwb-var', insertText);
                          }}
                          onClick={() => handleSelect(v)}
                          title={`Click to insert or drag: ${insertText}`}
                          className="w-full group flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-slate-950/70 hover:bg-indigo-500/15 border border-slate-800/70 hover:border-indigo-500/40 text-left transition-colors"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3 h-3 text-slate-600 group-hover:text-indigo-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono text-indigo-300 truncate">
                                {v.key}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {v.preview}
                              </div>
                            </div>
                          </div>
                          {isCopied ? (
                            <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-600 group-hover:text-slate-300 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2 border-t border-slate-800 bg-slate-900/50 text-[10px] text-slate-500">
        Click or drag a variable into an input field.
      </div>
    </div>
  );
}
