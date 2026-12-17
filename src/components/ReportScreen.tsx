import {
  consistencyLabel,
  trendDetail,
  trendHeadline,
  trendRate,
} from '../domain/report';
import type { ReportRange, ReportSummary, TrendSummary } from '../domain/types';
import {
  ChartIcon,
  TrendDownIcon,
  TrendSteadyIcon,
  TrendUpIcon,
} from './Icons';
import { ReportChart } from './ReportChart';

interface ReportScreenProps {
  report: ReportSummary;
  range: ReportRange;
  onRangeChange: (range: ReportRange) => void;
}

const TREND_ICONS: Record<TrendSummary['direction'], typeof ChartIcon> = {
  up: TrendUpIcon,
  down: TrendDownIcon,
  steady: TrendSteadyIcon,
  insufficient: TrendSteadyIcon,
};

export function ReportScreen({ report, range, onRangeChange }: ReportScreenProps) {
  const { trend } = report;
  const TrendIcon = TREND_ICONS[trend.direction];
  const rate = trendRate(trend);

  const targetValue = report.hasDailyActions
    ? `${report.onTargetDays}/${report.trackedDays}`
    : '—';

  const stats: Array<{ label: string; value: string }> = [
    { label: 'Avg fuel', value: `${report.averageFuel}%` },
    { label: 'Low days', value: String(report.lowDays) },
    { label: 'Days on target', value: targetValue },
    { label: 'Actions done', value: String(report.actionsLogged) },
  ];

  return (
    <div className="screen report-screen">
      <header className="screen-head">
        <p className="eyebrow">Progress</p>
        <h1 className="screen-title">Report</h1>
      </header>

      <div className="range-row">
        <div className="segmented range-segmented" role="group" aria-label="Report range">
          {([7, 30] as ReportRange[]).map((option) => (
            <button
              key={option}
              type="button"
              className={`segment-button ${range === option ? 'is-active' : ''}`}
              aria-pressed={range === option}
              onClick={() => onRangeChange(option)}
            >
              {option} days
            </button>
          ))}
        </div>
      </div>

      <section className={`trend-card trend-${trend.direction}`} aria-label="Fuel trend">
        <span className="trend-icon" aria-hidden="true">
          <TrendIcon size={26} />
        </span>
        <div className="trend-copy">
          <div className="trend-title-row">
            <h2 className="trend-title">{trendHeadline(trend)}</h2>
            {rate && <span className="trend-rate">{rate}</span>}
          </div>
          <p className="trend-detail">{trendDetail(trend)}</p>
        </div>
      </section>

      <section className="chart-card" aria-label="Fuel history chart">
        <div className="chart-head">
          <h2 className="chart-title">Fuel history</h2>
          <span className="chart-legend">
            <span className="legend-swatch" aria-hidden="true" />
            Low fuel 20%
          </span>
        </div>
        <ReportChart report={report} />
      </section>

      <section className="stat-grid" aria-label="Summary">
        {stats.map((stat) => (
          <div className="stat-tile" key={stat.label}>
            <span className="stat-value">{stat.value}</span>
            <span className="stat-label">{stat.label}</span>
          </div>
        ))}
      </section>

      {report.consistency.length > 0 && (
        <section className="consistency-section" aria-labelledby="consistency-heading">
          <div className="section-heading-row">
            <h2 id="consistency-heading" className="section-heading">
              Consistency
            </h2>
            <span className="section-hint">
              {report.trackedDays} {report.trackedDays === 1 ? 'day' : 'days'} tracked
            </span>
          </div>
          <div className="consistency-card">
            {report.consistency.map((row) => (
              <div className="consistency-row" key={row.actionId}>
                <span className="consistency-icon" aria-hidden="true">
                  {row.icon}
                </span>
                <div className="consistency-main">
                  <div className="consistency-top">
                    <span className="consistency-name">
                      {row.name.trim().length > 0 ? row.name.trim() : 'Untitled action'}
                    </span>
                    <span className="consistency-value">{consistencyLabel(row)}</span>
                  </div>
                  <div
                    className="consistency-bar"
                    role="progressbar"
                    aria-label={`${row.name} consistency`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(row.rate * 100)}
                  >
                    <span
                      className="consistency-fill"
                      style={{ width: `${Math.max(0, Math.min(100, row.rate * 100))}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
