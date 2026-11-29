import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Loader2, Trash2, X, Plus, AlertCircle } from 'lucide-react';
import { triggersApi } from '../../api/triggers.api';
import type { CronFrequency, TriggerType } from '../../types/flow.types';
import { describeCronExpression, formatTriggerSummary } from '../../utils/triggerSummary';

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

interface TriggersModalProps {
  userWorkflowId: number;
  onClose: () => void;
}

function getErrorMessage(err: unknown, fallback: string): string {
  return (
    (err as { response?: { data?: { message?: string } } })?.response?.data
      ?.message || fallback
  );
}

export function TriggersModal({ userWorkflowId, onClose }: TriggersModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [type, setType] = useState<TriggerType>('cron');
  const [frequency, setFrequency] = useState<CronFrequency>('daily');
  const [timeOfDay, setTimeOfDay] = useState('09:00');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1]);
  const [monthDay, setMonthDay] = useState<string>('1');
  const [expression, setExpression] = useState('*/5 * * * *');
  const [scheduleAt, setScheduleAt] = useState('');
  const [error, setError] = useState('');

  const { data: triggers = [], isLoading } = useQuery({
    queryKey: ['workflow-triggers', userWorkflowId],
    queryFn: () => triggersApi.getTriggers(userWorkflowId),
  });

  const toggleDayOfWeek = (day: number) => {
    setDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const addMutation = useMutation({
    mutationFn: async () => {
      setError('');
      let config: Record<string, unknown> | undefined;
      if (type === 'cron') {
        if (frequency === 'custom') {
          config = { frequency, expression };
        } else if (frequency === 'daily') {
          config = { frequency, timeOfDay };
        } else if (frequency === 'weekly') {
          config = { frequency, timeOfDay, daysOfWeek };
        } else {
          config = {
            frequency,
            timeOfDay,
            daysOfMonth: monthDay === 'L' ? 'L' : [Number(monthDay)],
          };
        }
      } else if (type === 'schedule') {
        config = { scheduleAt: new Date(scheduleAt).toISOString() };
      }
      await triggersApi.addTrigger(userWorkflowId, { name, type, config });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-triggers', userWorkflowId] });
      setName('');
      setError('');
    },
    onError: (err) => setError(getErrorMessage(err, 'Failed to add trigger.')),
  });

  const toggleMutation = useMutation({
    mutationFn: async (triggerId: number) => {
      setError('');
      await triggersApi.toggleTrigger(triggerId);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['workflow-triggers', userWorkflowId] }),
    onError: (err) => setError(getErrorMessage(err, 'Failed to toggle trigger.')),
  });

  const deleteMutation = useMutation({
    mutationFn: async (triggerId: number) => {
      setError('');
      await triggersApi.deleteTrigger(triggerId);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['workflow-triggers', userWorkflowId] }),
    onError: (err) => setError(getErrorMessage(err, 'Failed to delete trigger.')),
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">Manage Triggers</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMutation.mutate();
          }}
          className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3 mb-5"
        >
          <div className="text-xs font-semibold text-slate-200">Add New Trigger</div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Trigger name (e.g. Morning Sync)"
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as TriggerType)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="cron">Repeating Schedule (CRON)</option>
              <option value="schedule">One-Time Schedule</option>
            </select>
          </div>

          {type === 'cron' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as CronFrequency)}
                  className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="custom">Custom CRON Expression</option>
                </select>
                {frequency === 'custom' ? (
                  <input
                    required
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder="*/5 * * * *"
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
                  />
                ) : (
                  <input
                    type="time"
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                )}
              </div>

              {frequency === 'weekly' && (
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((d) => {
                    const selected = daysOfWeek.includes(d.value);
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => toggleDayOfWeek(d.value)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          selected
                            ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {frequency === 'monthly' && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">Day of month:</span>
                  <select
                    value={monthDay}
                    onChange={(e) => setMonthDay(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={String(d)}>
                        Day {d}
                      </option>
                    ))}
                    <option value="L">Last day of month</option>
                  </select>
                </div>
              )}

              {frequency === 'custom' && (
                <div className="px-3 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/25 text-[11px] text-indigo-200">
                  Schedule meaning:{' '}
                  <span className="font-semibold">
                    {describeCronExpression(expression)}
                  </span>
                </div>
              )}
            </div>
          )}

          {type === 'schedule' && (
            <input
              type="datetime-local"
              required
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          )}

          <button
            type="submit"
            disabled={addMutation.isPending}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            {addMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Add Trigger
          </button>
        </form>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-300">
            Configured Triggers ({triggers.length})
          </div>
          {isLoading ? (
            <div className="text-xs text-slate-500 py-4 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading triggers...
            </div>
          ) : triggers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
              No triggers configured yet. Add one above to automate this workflow.
            </div>
          ) : (
            triggers.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {t.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 shrink-0">
                      {t.type === 'cron'
                        ? 'Repeating'
                        : t.type === 'schedule'
                        ? 'One-Time'
                        : 'Webhook'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {formatTriggerSummary(t)}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-medium ${
                        t.isActive ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {t.isActive ? 'Active' : 'Paused'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={t.isActive}
                      aria-label={t.isActive ? 'Pause trigger' : 'Activate trigger'}
                      onClick={() => toggleMutation.mutate(t.id)}
                      disabled={toggleMutation.isPending}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus:outline-none disabled:opacity-50 ${
                        t.isActive
                          ? 'bg-emerald-500 border-emerald-400'
                          : 'bg-slate-700 border-slate-600'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          t.isActive ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(t.id)}
                    disabled={deleteMutation.isPending}
                    title="Delete trigger"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
