import { clampFuel, getFuelStatus } from '../domain/fuel';
import type { FuelStatus } from '../domain/types';
import type { FillBurst } from '../state/useBodyFuel';
import { FuelPumpImage } from './FuelPumpImage';

interface FuelGaugeProps {
  fuel: number;
  fillBurst: FillBurst | null;
}

const CX = 180;
const CY = 182;
const RADIUS = 118;
const ARC_PATH = `M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`;

const TICKS = Array.from({ length: 21 }, (_, index) => {
  const fraction = index / 20;
  const angle = Math.PI + fraction * Math.PI;
  const major = index % 5 === 0;
  const inner = major ? 132 : 134;
  const outer = major ? 146 : 141;
  return {
    key: index,
    x1: CX + Math.cos(angle) * inner,
    y1: CY + Math.sin(angle) * inner,
    x2: CX + Math.cos(angle) * outer,
    y2: CY + Math.sin(angle) * outer,
    major,
  };
});

const STATUS_COPY: Record<FuelStatus, string> = {
  ok: 'Good',
  low: 'Low fuel',
  empty: 'Empty',
};

export function FuelGauge({ fuel, fillBurst }: FuelGaugeProps) {
  const clamped = clampFuel(fuel);
  const status = getFuelStatus(clamped);
  const displayPercent = status === 'low' ? Math.max(1, Math.round(clamped)) : Math.round(clamped);
  const needleRotation = (Math.min(100, Math.max(0, clamped)) / 100) * 180;

  return (
    <section className={`gauge-card status-${status}`} aria-label="Fuel gauge">
      <div className="gauge-card-head">
        <div className="gauge-label-group">
          <span className="gauge-pump-badge">
            <FuelPumpImage size={31} />
          </span>
          <span className="gauge-label">Fuel level</span>
        </div>
        <span className="status-pill">
          <span className="status-dot" aria-hidden="true" />
          {STATUS_COPY[status]}
        </span>
      </div>

      <div
        className="gauge-visual"
        role="img"
        aria-label={`Fuel gauge: ${displayPercent}% fuel left. ${STATUS_COPY[status]}.`}
      >
        <svg className="gauge-svg" viewBox="0 0 360 236" aria-hidden="true" focusable="false">
          <defs>
            <radialGradient id="gaugeGlow" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx={CX} cy={CY - 12} r="158" fill="url(#gaugeGlow)" />

          <path
            className="gauge-rail"
            d={ARC_PATH}
            fill="none"
            strokeWidth="16"
            strokeLinecap="round"
          />

          <path
            className="gauge-fuel-arc"
            d={ARC_PATH}
            fill="none"
            strokeWidth="16"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${clamped} 100`}
            style={{ opacity: clamped < 0.5 ? 0 : 1 }}
          />

          {TICKS.map((tick) => (
            <line
              key={tick.key}
              className={tick.major ? 'gauge-tick gauge-tick-major' : 'gauge-tick'}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
            />
          ))}

          <text className="gauge-end-label" x={CX - RADIUS} y={224} textAnchor="middle">
            E
          </text>
          <text className="gauge-end-label" x={CX + RADIUS} y={224} textAnchor="middle">
            F
          </text>

          <g
            className="gauge-needle"
            style={{
              transform: `rotate(${needleRotation}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
            }}
          >
            <line
              x1={CX + 18}
              y1={CY}
              x2={CX - 88}
              y2={CY}
              stroke="#F7F2E4"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <circle cx={CX - 91} cy={CY} r="4.4" fill="#F7F2E4" />
          </g>

          <circle className="gauge-hub-ring" cx={CX} cy={CY} r="15" />
          <circle className="gauge-hub-dot" cx={CX} cy={CY} r="6" />
        </svg>

        <div className="gauge-readout" aria-hidden="true">
          <div className="gauge-number-row">
            <span className="gauge-number">{displayPercent}</span>
            <span className="gauge-percent">%</span>
          </div>
          <span className="gauge-caption">fuel left</span>
        </div>
      </div>

      {fillBurst && (
        <span key={fillBurst.key} className="fill-burst" aria-live="polite">
          +{fillBurst.amount}%
        </span>
      )}
    </section>
  );
}
