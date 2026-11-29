import { useState } from 'react';
import { Plus, Trash2, Code2 } from 'lucide-react';

export type RuleOperator =
  | '=='
  | '==='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | 'in'
  | '!!'
  | '!';

export type RuleValueType = 'auto' | 'string' | 'number' | 'boolean';

export interface SimpleConditionRow {
  id: string;
  field: string;
  operator: RuleOperator;
  value: string;
  valueType: RuleValueType;
}

export interface ConditionBuilderState {
  combinator: 'and' | 'or';
  rows: SimpleConditionRow[];
}

const OPERATOR_OPTIONS: { value: RuleOperator; label: string; needsValue: boolean }[] = [
  { value: '==', label: 'Equals (==)', needsValue: true },
  { value: '===', label: 'Strict Equals (===)', needsValue: true },
  { value: '!=', label: 'Not Equals (!=)', needsValue: true },
  { value: '>', label: 'Greater Than (>)', needsValue: true },
  { value: '>=', label: 'Greater or Equal (>=)', needsValue: true },
  { value: '<', label: 'Less Than (<)', needsValue: true },
  { value: '<=', label: 'Less or Equal (<=)', needsValue: true },
  { value: 'in', label: 'Contains', needsValue: true },
  { value: '!!', label: 'Exists / Is Truthy', needsValue: false },
  { value: '!', label: 'Is Empty / Missing', needsValue: false },
];

function createRowId() {
  return Math.random().toString(36).slice(2, 9);
}

function coerceValue(raw: string, type: RuleValueType): unknown {
  if (type === 'string') return raw;
  if (type === 'number') return Number(raw);
  if (type === 'boolean') return raw.trim().toLowerCase() === 'true';

  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return raw;
}

export function buildJsonLogicFromState(
  state: ConditionBuilderState
): Record<string, unknown> {
  const compiled = state.rows
    .filter((r) => r.field.trim().length > 0)
    .map((r) => {
      const varRef = { var: r.field.trim() };
      if (r.operator === '!' || r.operator === '!!') {
        return { [r.operator]: [varRef] };
      }
      const typedVal = coerceValue(r.value, r.valueType);
      if (r.operator === 'in') {
        // json-logic "in": [needle, haystack]
        return { in: [typedVal, varRef] };
      }
      return { [r.operator]: [varRef, typedVal] };
    });

  if (compiled.length === 0) {
    return { '==': [1, 1] };
  }
  if (compiled.length === 1) {
    return compiled[0];
  }
  return { [state.combinator]: compiled };
}

function parseSingleRule(expr: unknown): SimpleConditionRow | null {
  if (!expr || typeof expr !== 'object' || Array.isArray(expr)) return null;
  const entries = Object.entries(expr as Record<string, unknown>);
  if (entries.length !== 1) return null;
  const [op, args] = entries[0];
  if (!Array.isArray(args)) return null;

  if ((op === '!' || op === '!!') && args.length === 1) {
    const arg0 = args[0] as { var?: string };
    if (arg0 && typeof arg0 === 'object' && typeof arg0.var === 'string') {
      return {
        id: createRowId(),
        field: arg0.var,
        operator: op,
        value: '',
        valueType: 'auto',
      };
    }
  }

  if (op === 'in' && args.length === 2) {
    const haystack = args[1] as { var?: string };
    if (haystack && typeof haystack === 'object' && typeof haystack.var === 'string') {
      return {
        id: createRowId(),
        field: haystack.var,
        operator: 'in',
        value: String(args[0] ?? ''),
        valueType: typeof args[0] === 'number' ? 'number' : 'auto',
      };
    }
  }

  const binaryOps: RuleOperator[] = ['==', '===', '!=', '>', '>=', '<', '<='];
  if (binaryOps.includes(op as RuleOperator) && args.length === 2) {
    const left = args[0] as { var?: string };
    if (left && typeof left === 'object' && typeof left.var === 'string') {
      const right = args[1];
      return {
        id: createRowId(),
        field: left.var,
        operator: op as RuleOperator,
        value: right === null ? 'null' : String(right ?? ''),
        valueType:
          typeof right === 'number'
            ? 'number'
            : typeof right === 'boolean'
            ? 'boolean'
            : typeof right === 'string'
            ? 'string'
            : 'auto',
      };
    }
  }

  return null;
}

export function parseJsonLogicToState(
  expr?: Record<string, unknown> | null
): ConditionBuilderState {
  const defaultRow: SimpleConditionRow = {
    id: createRowId(),
    field: '$.nodes.trigger.status',
    operator: '==',
    value: 'ok',
    valueType: 'auto',
  };

  if (!expr || typeof expr !== 'object') {
    return { combinator: 'and', rows: [defaultRow] };
  }

  if (Array.isArray((expr as { and?: unknown[] }).and)) {
    const parsed = (expr as { and: unknown[] }).and
      .map(parseSingleRule)
      .filter((r): r is SimpleConditionRow => r !== null);
    if (parsed.length > 0) return { combinator: 'and', rows: parsed };
  }

  if (Array.isArray((expr as { or?: unknown[] }).or)) {
    const parsed = (expr as { or: unknown[] }).or
      .map(parseSingleRule)
      .filter((r): r is SimpleConditionRow => r !== null);
    if (parsed.length > 0) return { combinator: 'or', rows: parsed };
  }

  const single = parseSingleRule(expr);
  if (single) {
    return { combinator: 'and', rows: [single] };
  }

  return { combinator: 'and', rows: [defaultRow] };
}

interface ConditionRuleBuilderProps {
  value: ConditionBuilderState;
  onChange: (next: ConditionBuilderState) => void;
  activeRowId: string | null;
  onFocusRowField: (rowId: string) => void;
}

export function ConditionRuleBuilder({
  value,
  onChange,
  activeRowId,
  onFocusRowField,
}: ConditionRuleBuilderProps) {
  const [showJsonPreview, setShowJsonPreview] = useState(false);

  const updateRow = (id: string, patch: Partial<SimpleConditionRow>) => {
    onChange({
      ...value,
      rows: value.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const addRow = () => {
    const newRow: SimpleConditionRow = {
      id: createRowId(),
      field: '',
      operator: '==',
      value: '',
      valueType: 'auto',
    };
    onChange({ ...value, rows: [...value.rows, newRow] });
    onFocusRowField(newRow.id);
  };

  const removeRow = (id: string) => {
    if (value.rows.length <= 1) return;
    onChange({ ...value, rows: value.rows.filter((r) => r.id !== id) });
  };

  const compiledJson = buildJsonLogicFromState(value);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Match</span>
          <select
            value={value.combinator}
            onChange={(e) =>
              onChange({ ...value, combinator: e.target.value as 'and' | 'or' })
            }
            className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs font-medium text-amber-300 focus:outline-none focus:border-amber-500"
          >
            <option value="and">ALL rules (AND)</option>
            <option value="or">ANY rule (OR)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowJsonPreview((p) => !p)}
          className="text-[11px] text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
        >
          <Code2 className="w-3.5 h-3.5" />
          {showJsonPreview ? 'Hide JSON' : 'Preview JSON'}
        </button>
      </div>

      <div className="space-y-2.5">
        {value.rows.map((row, index) => {
          const opDef =
            OPERATOR_OPTIONS.find((o) => o.value === row.operator) ||
            OPERATOR_OPTIONS[0];
          const isFocused = activeRowId === row.id;

          return (
            <div
              key={row.id}
              className={`rounded-xl border p-2.5 space-y-2 bg-slate-950/70 transition-colors ${
                isFocused ? 'border-amber-500/60' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Condition {index + 1}
                </span>
                {value.rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    className="p-1 rounded text-slate-500 hover:text-rose-400"
                    title="Remove condition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  Variable / Field (click or drop from Input Variables)
                </label>
                <input
                  required
                  value={row.field}
                  onFocus={() => onFocusRowField(row.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped =
                      e.dataTransfer.getData('application/flowwb-var') ||
                      e.dataTransfer.getData('text/plain');
                    if (dropped) {
                      const clean = dropped.replace(/^{{|}}$/g, '').trim();
                      updateRow(row.id, { field: clean });
                    }
                  }}
                  onChange={(e) => updateRow(row.id, { field: e.target.value })}
                  placeholder="$.nodes.wn_1.data.userId"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className={opDef.needsValue ? 'grid grid-cols-2 gap-2' : ''}>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Operator
                  </label>
                  <select
                    value={row.operator}
                    onChange={(e) =>
                      updateRow(row.id, { operator: e.target.value as RuleOperator })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {OPERATOR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                {opDef.needsValue && (
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      Expected Value
                    </label>
                    <div className="flex gap-1">
                      <input
                        value={row.value}
                        onChange={(e) => updateRow(row.id, { value: e.target.value })}
                        placeholder="e.g. 1 or active"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                      <select
                        value={row.valueType}
                        onChange={(e) =>
                          updateRow(row.id, {
                            valueType: e.target.value as RuleValueType,
                          })
                        }
                        title="Value type"
                        className="w-16 px-1 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[10px] text-slate-300"
                      >
                        <option value="auto">Auto</option>
                        <option value="string">Str</option>
                        <option value="number">Num</option>
                        <option value="boolean">Bool</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={addRow}
        className="w-full py-1.5 px-3 rounded-xl border border-dashed border-amber-500/40 hover:bg-amber-500/10 text-amber-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Condition Rule
      </button>

      {showJsonPreview && (
        <pre className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-amber-200/80 overflow-x-auto">
          {JSON.stringify(compiledJson, null, 2)}
        </pre>
      )}
    </div>
  );
}
