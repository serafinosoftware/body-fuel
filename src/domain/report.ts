import { countLogsInRange } from './actions';
import { LOW_FUEL_THRESHOLD } from './constants';
import {
  addCalendarDays,
  dateKey,
  enumerateDateKeys,
  shiftDateKey,
  startOfWeek,
} from './dates';
import { dayStartForKey } from './history';
import type {
  ActionLog,
  AppState,
  ConsistencyRow,
  FuelAction,
  ReportPoint,
  ReportSummary,
  TrendSummary,
} from './types';

export const TREND_THRESHOLD_PER_DAY = 0.5;

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Linear trend over a series of daily fuel readings (nulls are skipped). */
export function detectTrend(points: ReportPoint[]): TrendSummary {
  const samples = points
    .map((point, index) => ({ x: index, fuel: point.fuel }))
    .filter((sample): sample is { x: number; fuel: number } => sample.fuel !== null);

  if (samples.length < 2) {
    return {
      direction: 'insufficient',
      slopePerDay: 0,
      totalChange: 0,
      spanDays: samples.length === 1 ? 1 : 0,
      dataPoints: samples.length,
    };
  }

  const first = samples[0];
  const last = samples[samples.length - 1];
  const spanDays = last.x - first.x + 1;
  const totalChange = last.fuel - first.fuel;

  if (spanDays < 2) {
    return {
      direction: 'insufficient',
      slopePerDay: 0,
      totalChange,
      spanDays,
      dataPoints: samples.length,
    };
  }

  const meanX = samples.reduce((sum, sample) => sum + sample.x, 0) / samples.length;
  const meanY = samples.reduce((sum, sample) => sum + sample.fuel, 0) / samples.length;
  let covariance = 0;
  let varianceX = 0;
  for (const sample of samples) {
    covariance += (sample.x - meanX) * (sample.fuel - meanY);
    varianceX += (sample.x - meanX) ** 2;
  }
  const slope = varianceX === 0 ? 0 : covariance / varianceX;

  let direction: TrendSummary['direction'] = 'steady';
  if (slope >= TREND_THRESHOLD_PER_DAY && totalChange >= 1) {
    direction = 'up';
  } else if (slope <= -TREND_THRESHOLD_PER_DAY && totalChange <= -1) {
    direction = 'down';
  }

  return {
    direction,
    slopePerDay: Math.round(slope * 100) / 100,
    totalChange: Math.round(totalChange * 100) / 100,
    spanDays,
    dataPoints: samples.length,
  };
}

function buildConsistency(
  actions: FuelAction[],
  logs: ActionLog[],
  trackedKeys: string[],
  now: number,
): ConsistencyRow[] {
  if (trackedKeys.length === 0) return [];

  const firstDayStart = dayStartForKey(trackedKeys[0]);
  const currentWeekStart = startOfWeek(now);
  const rows: ConsistencyRow[] = [];

  for (const action of actions) {
    if (!action.enabled) continue;

    if (action.period === 'daily') {
      let met = 0;
      for (const key of trackedKeys) {
        const dayStart = dayStartForKey(key);
        const dayEnd = addCalendarDays(dayStart, 1);
        const count = countLogsInRange(logs, action.id, dayStart, dayEnd);
        if (count >= action.target) met += 1;
      }
      rows.push({
        actionId: action.id,
        name: action.name,
        icon: action.icon,
        period: action.period,
        target: action.target,
        met,
        total: trackedKeys.length,
        rate: trackedKeys.length === 0 ? 0 : met / trackedKeys.length,
        unit: 'days',
      });
      continue;
    }

    // Weekly actions: count calendar weeks touched by the tracked range.
    let met = 0;
    let total = 0;
    let weekStart = startOfWeek(firstDayStart);
    let guard = 0;
    while (weekStart <= currentWeekStart && guard < 600) {
      const weekEnd = addCalendarDays(weekStart, 7);
      const count = countLogsInRange(logs, action.id, weekStart, weekEnd);
      if (count >= action.target) met += 1;
      total += 1;
      weekStart = weekEnd;
      guard += 1;
    }
    rows.push({
      actionId: action.id,
      name: action.name,
      icon: action.icon,
      period: action.period,
      target: action.target,
      met,
      total,
      rate: total === 0 ? 0 : met / total,
      unit: 'weeks',
    });
  }

  return rows;
}

/** Build the complete report for the last 7 or 30 local calendar days. */
export function buildReport(state: AppState, rangeDays: number, now: number): ReportSummary {
  const todayKey = dateKey(now);
  const startKey = shiftDateKey(todayKey, -(rangeDays - 1));
  const historyMap = new Map(state.history.map((point) => [point.date, point.fuel]));
  const keys = enumerateDateKeys(startKey, todayKey);

  const points: ReportPoint[] = keys.map((date) => {
    if (date === todayKey) return { date, fuel: Math.round(state.fuel * 100) / 100 };
    const value = historyMap.get(date);
    return { date, fuel: value === undefined ? null : value };
  });

  const trend = detectTrend(points);
  const available = points.filter(
    (point): point is { date: string; fuel: number } => point.fuel !== null,
  );

  const firstAvailableIndex = points.findIndex((point) => point.fuel !== null);
  const trackedKeys = firstAvailableIndex >= 0 ? points.slice(firstAvailableIndex).map((p) => p.date) : [];
  const trackedDays = trackedKeys.length;

  const averageFuel =
    available.length === 0
      ? 0
      : Math.round(available.reduce((sum, point) => sum + point.fuel, 0) / available.length);

  const lowDays = available.filter((point) => point.fuel <= LOW_FUEL_THRESHOLD).length;
  const emptyDays = available.filter((point) => point.fuel <= 0).length;

  const rangeStartMs = dayStartForKey(startKey);
  const actionsLogged = state.logs.filter(
    (log) => log.at >= rangeStartMs && log.at <= now,
  ).length;

  const enabledActions = state.actions.filter((action) => action.enabled);
  const dailyActions = enabledActions.filter((action) => action.period === 'daily');

  let onTargetDays = 0;
  if (dailyActions.length > 0) {
    for (const key of trackedKeys) {
      const dayStart = dayStartForKey(key);
      const dayEnd = addCalendarDays(dayStart, 1);
      const allMet = dailyActions.every(
        (action) => countLogsInRange(state.logs, action.id, dayStart, dayEnd) >= action.target,
      );
      if (allMet) onTargetDays += 1;
    }
  }

  return {
    rangeDays,
    points,
    trend,
    averageFuel,
    lowDays,
    emptyDays,
    actionsLogged,
    onTargetDays,
    trackedDays,
    hasDailyActions: dailyActions.length > 0,
    consistency: buildConsistency(enabledActions, state.logs, trackedKeys, now),
  };
}

export function trendHeadline(trend: TrendSummary): string {
  switch (trend.direction) {
    case 'up':
      return 'Trending up';
    case 'down':
      return 'Trending down';
    case 'steady':
      return 'Holding steady';
    default:
      return 'Not enough data';
  }
}

export function trendDetail(trend: TrendSummary): string {
  const span = `${trend.spanDays} ${trend.spanDays === 1 ? 'day' : 'days'}`;
  if (trend.direction === 'insufficient') {
    return 'Check back after a couple of days.';
  }
  if (trend.direction === 'steady') {
    return `Fuel is steady over ${span}.`;
  }
  const points = Math.abs(Math.round(trend.totalChange));
  if (trend.direction === 'up') {
    return `Fuel rose ${points} ${points === 1 ? 'pt' : 'pts'} over ${span}.`;
  }
  return `Fuel fell ${points} ${points === 1 ? 'pt' : 'pts'} over ${span}.`;
}

export function trendRate(trend: TrendSummary): string {
  if (trend.direction === 'insufficient') return '';
  const sign = trend.slopePerDay > 0 ? '+' : trend.slopePerDay < 0 ? '−' : '';
  return `${sign}${Math.abs(trend.slopePerDay).toFixed(1)} pts/day`;
}

export function consistencyLabel(row: ConsistencyRow): string {
  return `${row.met}/${row.total} ${row.unit}`;
}

export function rangeLabel(rangeDays: number): string {
  return rangeDays === 7 ? 'Last 7 days' : 'Last 30 days';
}

export function roundSummary(summary: ReportSummary): ReportSummary {
  return {
    ...summary,
    trend: {
      ...summary.trend,
      slopePerDay: roundOne(summary.trend.slopePerDay),
      totalChange: roundOne(summary.trend.totalChange),
    },
  };
}
