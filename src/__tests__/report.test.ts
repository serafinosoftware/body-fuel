import { describe, expect, it } from 'vitest';
import {
  buildReport,
  consistencyLabel,
  detectTrend,
  trendDetail,
  trendHeadline,
  trendRate,
} from '../domain/report';
import type { ReportPoint } from '../domain/types';
import { createFreshState } from '../state/seed';

const local = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();

function points(values: Array<number | null>): ReportPoint[] {
  return values.map((fuel, index) => ({
    date: `2026-03-${String(10 + index).padStart(2, '0')}`,
    fuel,
  }));
}

describe('detectTrend', () => {
  it('returns insufficient data for fewer than two samples', () => {
    expect(detectTrend([]).direction).toBe('insufficient');
    expect(detectTrend(points([50])).direction).toBe('insufficient');
  });

  it('detects an upward trend', () => {
    const trend = detectTrend(points([40, 45, 52, 60, 68, 75, 84]));
    expect(trend.direction).toBe('up');
    expect(trend.totalChange).toBeGreaterThan(0);
    expect(trend.slopePerDay).toBeGreaterThan(0);
    expect(trend.spanDays).toBe(7);
    expect(trendHeadline(trend)).toBe('Trending up');
    expect(trendDetail(trend)).toContain('rose');
    expect(trendRate(trend)).toMatch(/^\+\d+\.\d pts\/day$/);
  });

  it('detects a downward trend', () => {
    const trend = detectTrend(points([85, 74, 66, 55, 48, 36, 24]));
    expect(trend.direction).toBe('down');
    expect(trendHeadline(trend)).toBe('Trending down');
    expect(trendDetail(trend)).toContain('fell');
    expect(trendRate(trend)).toMatch(/^−\d+\.\d pts\/day$/);
  });

  it('treats flat or noisy data with tiny slope as steady', () => {
    const flat = detectTrend(points([60, 60, 60, 60, 60, 60, 60]));
    expect(flat.direction).toBe('steady');
    expect(trendHeadline(flat)).toBe('Holding steady');
    expect(trendDetail(flat)).toContain('steady over 7 days');
    expect(trendRate(flat)).toBe('0.0 pts/day');

    const jitter = detectTrend(points([60, 61, 59, 61, 60, 59, 60]));
    expect(jitter.direction).toBe('steady');
  });

  it('skips missing days and still computes a span', () => {
    const trend = detectTrend(points([null, null, 40, 50, null, 60, null]));
    expect(trend.direction).toBe('up');
    expect(trend.dataPoints).toBe(3);
    expect(trend.spanDays).toBe(4);
  });
});

describe('buildReport', () => {
  const now = local(2026, 3, 11, 12);

  function makeState() {
    const base = createFreshState(now);
    return {
      ...base,
      fuel: 50,
      history: [
        { date: '2026-03-05', fuel: 80 },
        { date: '2026-03-06', fuel: 72 },
        { date: '2026-03-07', fuel: 60 },
        { date: '2026-03-08', fuel: 50 },
        { date: '2026-03-09', fuel: 40 },
        { date: '2026-03-10', fuel: 30 },
        { date: '2026-03-11', fuel: 50 },
      ],
      logs: [
        { id: '1', actionId: 'drink', at: local(2026, 3, 9, 8) },
        { id: '2', actionId: 'drink', at: local(2026, 3, 9, 15) },
        { id: '3', actionId: 'meal', at: local(2026, 3, 9, 12) },
        { id: '4', actionId: 'meal', at: local(2026, 3, 9, 18) },
        { id: '5', actionId: 'drink', at: local(2026, 3, 10, 8) },
        { id: '6', actionId: 'shower', at: local(2026, 3, 9, 20) },
      ],
    };
  }

  it('builds 7-day summary with stats and consistency', () => {
    const report = buildReport(makeState(), 7, now);
    expect(report.rangeDays).toBe(7);
    expect(report.points).toHaveLength(7);
    expect(report.points[0].date).toBe('2026-03-05');
    expect(report.points[6]).toEqual({ date: '2026-03-11', fuel: 50 });
    expect(report.averageFuel).toBe(Math.round((80 + 72 + 60 + 50 + 40 + 30 + 50) / 7));
    expect(report.lowDays).toBe(0);
    expect(report.emptyDays).toBe(0);
    expect(report.actionsLogged).toBe(6);
    expect(report.trackedDays).toBe(7);
    expect(report.hasDailyActions).toBe(true);
    expect(report.onTargetDays).toBe(1);

    const drinkRow = report.consistency.find((row) => row.actionId === 'drink');
    expect(drinkRow).toMatchObject({ met: 1, total: 7, unit: 'days' });
    expect(consistencyLabel(drinkRow!)).toBe('1/7 days');
    const showerRow = report.consistency.find((row) => row.actionId === 'shower');
    expect(showerRow?.unit).toBe('weeks');
  });

  it('counts low and empty days and handles 30-day gaps', () => {
    const state = makeState();
    state.history = [
      { date: '2026-03-08', fuel: 18 },
      { date: '2026-03-09', fuel: 0 },
      { date: '2026-03-10', fuel: 60 },
    ];
    const report = buildReport(state, 30, now);
    expect(report.points).toHaveLength(30);
    expect(report.points.filter((p) => p.fuel === null)).toHaveLength(26);
    expect(report.lowDays).toBe(2);
    expect(report.emptyDays).toBe(1);
    // Tracked days start at the first available reading.
    expect(report.trackedDays).toBe(4);
    expect(report.consistency.find((row) => row.actionId === 'drink')).toMatchObject({
      met: 1,
      total: 4,
    });
  });

  it('reports first-run empty history as insufficient with zero stats', () => {
    const state = createFreshState(now);
    state.history = [];
    const report = buildReport(state, 7, now);
    expect(report.trend.direction).toBe('insufficient');
    expect(report.trackedDays).toBe(1);
    expect(report.averageFuel).toBe(100);
    expect(report.consistency.every((row) => row.met === 0)).toBe(true);
  });
});
