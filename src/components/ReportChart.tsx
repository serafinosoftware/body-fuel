import { useId } from 'react';
import { LOW_FUEL_THRESHOLD, WARNING_COLOR } from '../domain/constants';
import { formatMonthDay, formatWeekday } from '../domain/dates';
import { trendDetail, trendHeadline } from '../domain/report';
import type { ReportSummary, TrendSummary } from '../domain/types';

interface ReportChartProps {
  report: ReportSummary;
}

const ACCENT: Record<TrendSummary['direction'], string> = {
  up: '#7AD3A0',
  down: '#FF9086',
  steady: '#A9BAB0',
  insufficient: '#7F8F86',
};

const CHART_SURFACE = '#121A15';

const WIDTH = 340;
const HEIGHT = 202;
const LEFT = 34;
const RIGHT = 10;
const TOP = 14;
const BOTTOM = 30;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const BASE_Y = TOP + PLOT_HEIGHT;
const WARNING_FUEL = LOW_FUEL_THRESHOLD;

interface ChartPoint {
  index: number;
  date: string;
  fuel: number;
  x: number;
  y: number;
}

function buildSegments(points: ChartPoint[]): ChartPoint[][] {
  const segments: ChartPoint[][] = [];
  let current: ChartPoint[] = [];
  points.forEach((point, position) => {
    current.push(point);
    const next = points[position + 1];
    if (!next || next.index !== point.index + 1) {
      segments.push(current);
      current = [];
    }
  });
  return segments;
}

export function ReportChart({ report }: ReportChartProps) {
  const gradientId = `fuel-area-${useId().replace(/:/g, '')}`;
  const accent = ACCENT[report.trend.direction];
  const total = report.points.length;

  const xAt = (index: number): number =>
    total <= 1 ? LEFT + PLOT_WIDTH : LEFT + (index / (total - 1)) * PLOT_WIDTH;
  const yAt = (fuel: number): number =>
    TOP + (1 - Math.min(100, Math.max(0, fuel)) / 100) * PLOT_HEIGHT;

  const chartPoints: ChartPoint[] = [];
  report.points.forEach((point, index) => {
    if (point.fuel === null) return;
    chartPoints.push({
      index,
      date: point.date,
      fuel: point.fuel,
      x: xAt(index),
      y: yAt(point.fuel),
    });
  });

  const segments = buildSegments(chartPoints);
  const lastPoint = chartPoints[chartPoints.length - 1];

  const labelIndices =
    total === 7 ? [0, 2, 4, 6] : [0, 7, 14, 21, total - 1].filter((value) => value < total);

  const formatXLabel = (index: number): string => {
    const point = report.points[index];
    if (!point) return '';
    return total <= 7 ? formatWeekday(point.date) : formatMonthDay(point.date);
  };

  const labelForPoint = (point: ChartPoint): string =>
    `${point.date}: ${Math.round(point.fuel)}% fuel`;

  return (
    <figure className="report-chart">
      <figcaption className="sr-only">
        Fuel history chart. {trendHeadline(report.trend)}. {trendDetail(report.trend)}
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="chart-svg"
        role="img"
        aria-label={`Fuel history over the last ${report.rangeDays} days. ${trendHeadline(
          report.trend,
        )}. ${trendDetail(report.trend)}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.24" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 50, 100].map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={LEFT}
                y1={y}
                x2={LEFT + PLOT_WIDTH}
                y2={y}
                stroke="rgba(244, 239, 227, 0.11)"
                strokeWidth="1"
              />
              <text x={LEFT - 8} y={y + 4} textAnchor="end" className="chart-axis-label">
                {tick}
              </text>
            </g>
          );
        })}

        <line
          x1={LEFT}
          y1={yAt(WARNING_FUEL)}
          x2={LEFT + PLOT_WIDTH}
          y2={yAt(WARNING_FUEL)}
          stroke={WARNING_COLOR}
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />

        {segments.map((segment) => {
          if (segment.length < 2) return null;
          const linePath = segment
            .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
            .join(' ');
          const areaPath = `${linePath} L ${segment[segment.length - 1].x.toFixed(2)} ${BASE_Y} L ${segment[0].x.toFixed(2)} ${BASE_Y} Z`;
          return (
            <g key={`segment-${segment[0].index}`}>
              <path d={areaPath} fill={`url(#${gradientId})`} />
              <path
                d={linePath}
                fill="none"
                stroke={accent}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {chartPoints.map((point) => {
          const isLast = lastPoint !== undefined && point.index === lastPoint.index;
          if (isLast) {
            return (
              <g key={point.date}>
                <circle cx={point.x} cy={point.y} r="9" fill={accent} opacity="0.14" />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="4.8"
                  fill={CHART_SURFACE}
                  stroke={accent}
                  strokeWidth="2.8"
                />
              </g>
            );
          }
          return (
            <circle
              key={point.date}
              cx={point.x}
              cy={point.y}
              r={total > 14 ? 2.5 : 3.2}
              fill={CHART_SURFACE}
              stroke={accent}
              strokeWidth="2"
            />
          );
        })}

        {labelIndices.map((index) => {
          const x = xAt(index);
          const anchor =
            index === 0 ? 'start' : index === total - 1 ? 'end' : 'middle';
          return (
            <text
              key={index}
              x={x}
              y={HEIGHT - 5}
              textAnchor={anchor}
              className="chart-axis-label"
            >
              {formatXLabel(index)}
            </text>
          );
        })}
      </svg>

      <ul className="sr-only">
        {chartPoints.map((point) => (
          <li key={point.date}>{labelForPoint(point)}</li>
        ))}
      </ul>
    </figure>
  );
}
