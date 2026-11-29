import { Plus, Trash2, GitBranch } from 'lucide-react';
import {
  ConditionRuleBuilder,
  buildJsonLogicFromState,
  parseJsonLogicToState,
  type ConditionBuilderState,
} from './ConditionRuleBuilder';
import type { Rule } from '../../types/flow.types';

export interface ConditionBranchDraft {
  localId: string;
  id?: number;
  label: string;
  state: ConditionBuilderState;
}

export function createBranchDraft(
  index: number,
  existing?: Pick<Rule, 'id' | 'label' | 'expression'>
): ConditionBranchDraft {
  return {
    localId: Math.random().toString(36).slice(2, 9),
    id: existing?.id,
    label: existing?.label || `Branch ${index + 1}`,
    state: parseJsonLogicToState(existing?.expression ?? null),
  };
}

export function serializeBranchesToRules(branches: ConditionBranchDraft[]) {
  return branches.map((b, idx) => ({
    ...(b.id ? { id: b.id } : {}),
    label: b.label.trim() || `Branch ${idx + 1}`,
    expression: buildJsonLogicFromState(b.state),
  }));
}

interface MultiBranchConditionEditorProps {
  branches: ConditionBranchDraft[];
  onChange: (next: ConditionBranchDraft[]) => void;
  activeTarget: { branchLocalId: string; rowId: string } | null;
  onFocusTarget: (target: { branchLocalId: string; rowId: string }) => void;
}

export function MultiBranchConditionEditor({
  branches,
  onChange,
  activeTarget,
  onFocusTarget,
}: MultiBranchConditionEditorProps) {
  const updateBranch = (
    localId: string,
    patch: Partial<ConditionBranchDraft>
  ) => {
    onChange(
      branches.map((b) => (b.localId === localId ? { ...b, ...patch } : b))
    );
  };

  const addBranch = () => {
    const newBranch = createBranchDraft(branches.length);
    onChange([...branches, newBranch]);
    if (newBranch.state.rows[0]) {
      onFocusTarget({
        branchLocalId: newBranch.localId,
        rowId: newBranch.state.rows[0].id,
      });
    }
  };

  const removeBranch = (localId: string) => {
    if (branches.length <= 1) return;
    onChange(branches.filter((b) => b.localId !== localId));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5" />
          Output Branches ({branches.length} + Default)
        </div>
        <button
          type="button"
          onClick={addBranch}
          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
        >
          <Plus className="w-3 h-3" />
          Add Branch
        </button>
      </div>

      <div className="space-y-3">
        {branches.map((branch, idx) => (
          <div
            key={branch.localId}
            className="rounded-xl border border-amber-500/25 bg-slate-950/60 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                  Out {idx + 1}
                </span>
                <input
                  required
                  value={branch.label}
                  onChange={(e) =>
                    updateBranch(branch.localId, { label: e.target.value })
                  }
                  placeholder={`Branch ${idx + 1} label`}
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-medium text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {branches.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeBranch(branch.localId)}
                  className="p-1 rounded text-slate-500 hover:text-rose-400"
                  title="Remove branch"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <ConditionRuleBuilder
              value={branch.state}
              onChange={(state) => updateBranch(branch.localId, { state })}
              activeRowId={
                activeTarget?.branchLocalId === branch.localId
                  ? activeTarget.rowId
                  : null
              }
              onFocusRowField={(rowId) =>
                onFocusTarget({ branchLocalId: branch.localId, rowId })
              }
            />
          </div>
        ))}
      </div>

      <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 px-3 py-2 text-[11px] text-slate-400">
        A <span className="text-slate-200 font-medium">Default (Else)</span> output handle is automatically added on the canvas for when no branch matches.
      </div>
    </div>
  );
}
