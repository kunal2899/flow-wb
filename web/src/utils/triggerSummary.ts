import type { UserWorkflowTrigger } from '../types/flow.types';

const WEEKDAY_NAMES: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun',
};

const MONTH_NAMES: Record<number, string> = {
  1: 'Jan',
  2: 'Feb',
  3: 'Mar',
  4: 'Apr',
  5: 'May',
  6: 'Jun',
  7: 'Jul',
  8: 'Aug',
  9: 'Sep',
  10: 'Oct',
  11: 'Nov',
  12: 'Dec',
};

function formatTime24To12(hour: number, minute: number): string {
  if (Number.isNaN(hour) || Number.isNaN(minute)) return '';
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mm = String(minute).padStart(2, '0');
  return `${h12}:${mm} ${period}`;
}

function formatTimeOfDay(timeOfDay?: unknown): string {
  if (typeof timeOfDay !== 'string' || !timeOfDay.includes(':')) return '';
  const [h, m] = timeOfDay.split(':').map(Number);
  return formatTime24To12(h, m);
}

function formatDayList(days: unknown, names: Record<number, string>): string {
  const arr = Array.isArray(days) ? days : days !== undefined ? [days] : [];
  return arr
    .map((d) => names[Number(d)] ?? String(d))
    .join(', ');
}

function formatNumberList(days: unknown): string {
  if (days === 'L') return 'last day';
  const arr = Array.isArray(days) ? days : days !== undefined ? [days] : [];
  return arr.map((d) => `day ${d}`).join(', ');
}

export function describeCronExpression(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed) return 'Custom schedule';

  const lower = trimmed.toLowerCase();
  if (lower === '@yearly' || lower === '@annually') return 'Once a year on Jan 1';
  if (lower === '@monthly') return 'On day 1 of every month at 12:00 AM';
  if (lower === '@weekly') return 'Every Sunday at 12:00 AM';
  if (lower === '@daily' || lower === '@midnight') return 'Every day at 12:00 AM';
  if (lower === '@hourly') return 'Every hour';
  if (lower === '@weekdays') return 'Every weekday (Mon–Fri) at 12:00 AM';
  if (lower === '@weekends') return 'Every weekend (Sat–Sun) at 12:00 AM';
  if (lower === '@minutely') return 'Every minute';
  if (lower === '@secondly') return 'Every second';

  const parts = trimmed.split(/\s+/);
  if (parts.length !== 5) return 'Custom repeating schedule';

  const [min, hour, dom, month, dow] = parts;

  // Every minute / every N minutes
  if (min === '*' && hour === '*' && dom === '*' && month === '*' && dow === '*') {
    return 'Every minute';
  }
  const minStep = min.match(/^\*\/(\d+)$/);
  if (minStep && hour === '*' && dom === '*' && month === '*' && dow === '*') {
    const n = Number(minStep[1]);
    return n === 1 ? 'Every minute' : `Every ${n} minutes`;
  }

  // Every N hours
  const hourStep = hour.match(/^\*\/(\d+)$/);
  if (/^\d+$/.test(min) && hourStep && dom === '*' && month === '*' && dow === '*') {
    const n = Number(hourStep[1]);
    const m = Number(min);
    const base = n === 1 ? 'Every hour' : `Every ${n} hours`;
    return m === 0 ? base : `${base} at minute ${m}`;
  }

  // Specific time of day
  const isFixedTime = /^\d+$/.test(min) && /^\d+$/.test(hour);
  const timeStr = isFixedTime
    ? `at ${formatTime24To12(Number(hour), Number(min))}`
    : '';

  if (isFixedTime && dom === '*' && month === '*' && dow === '*') {
    return `Every day ${timeStr}`;
  }

  if (isFixedTime && dom === '*' && month === '*' && dow !== '*') {
    if (dow === '1-5') return `Every weekday (Mon–Fri) ${timeStr}`;
    if (dow === '0,6' || dow === '6,0' || dow === '6-7') {
      return `Every weekend (Sat–Sun) ${timeStr}`;
    }
    const dayLabels = dow
      .split(',')
      .map((d) => WEEKDAY_NAMES[Number(d)] || d)
      .join(', ');
    return `Every ${dayLabels} ${timeStr}`;
  }

  if (isFixedTime && dom !== '*' && month === '*' && dow === '*') {
    return `On day ${dom} of every month ${timeStr}`;
  }

  if (isFixedTime && dom !== '*' && month !== '*' && dow === '*') {
    const monthLabels = month
      .split(',')
      .map((m) => MONTH_NAMES[Number(m)] || m)
      .join(', ');
    return `Every ${monthLabels} on day ${dom} ${timeStr}`;
  }

  // General readable fallback without raw symbols
  const fragments: string[] = [];
  if (minStep) fragments.push(`every ${minStep[1]} min`);
  else if (min === '*') fragments.push('every minute');
  else if (isFixedTime) fragments.push(timeStr);

  if (!isFixedTime && hourStep) fragments.push(`every ${hourStep[1]} hr`);
  if (dom !== '*') fragments.push(`on day ${dom}`);
  if (month !== '*') {
    const mLabels = month
      .split(',')
      .map((m) => MONTH_NAMES[Number(m)] || m)
      .join(', ');
    fragments.push(`in ${mLabels}`);
  }
  if (dow !== '*') {
    const dLabels = dow
      .split(',')
      .map((d) => WEEKDAY_NAMES[Number(d)] || d)
      .join(', ');
    fragments.push(`on ${dLabels}`);
  }

  if (fragments.length === 0) return 'Custom repeating schedule';
  const sentence = fragments.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function formatTriggerSummary(trigger: UserWorkflowTrigger): string {
  const cfg = trigger.config || {};

  if (trigger.type === 'cron') {
    const frequency = String(cfg.frequency || '');
    const timeStr = formatTimeOfDay(cfg.timeOfDay);

    if (frequency === 'daily') {
      return timeStr ? `Every day at ${timeStr}` : 'Every day';
    }
    if (frequency === 'weekly') {
      const days = formatDayList(cfg.daysOfWeek, WEEKDAY_NAMES);
      return `Every ${days || 'week'}${timeStr ? ` at ${timeStr}` : ''}`;
    }
    if (frequency === 'monthly') {
      const days = formatNumberList(cfg.daysOfMonth);
      return `Monthly on ${days || '1st'}${timeStr ? ` at ${timeStr}` : ''}`;
    }
    if (frequency === 'custom' && typeof cfg.expression === 'string') {
      return describeCronExpression(cfg.expression);
    }
    return 'Repeating schedule';
  }

  if (trigger.type === 'schedule') {
    const scheduleAt = cfg.scheduleAt;
    if (typeof scheduleAt === 'string') {
      const dt = new Date(scheduleAt);
      if (!Number.isNaN(dt.getTime())) {
        return `Runs once on ${dt.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })} at ${dt.toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        })}`;
      }
    }
    return 'One-time scheduled run';
  }

  return 'Webhook trigger';
}
