import { FUEL_BAR_COUNT } from '../domain/constants';
import { fuelBarCount, getFuelStatus } from '../domain/fuel';
import { FuelPumpImage } from './FuelPumpImage';

interface FuelGaugeProps {
  fuel: number;
}

const WIDTH = 360;
const HEIGHT = 206;
const CX = WIDTH / 2;
const CY = 178;
const INNER_RADIUS = 88;
const OUTER_RADIUS = 148;

const BARS = Array.from({ length: FUEL_BAR_COUNT }, (_, index) => {
  const angle = Math.PI - (index / (FUEL_BAR_COUNT - 1)) * Math.PI;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    index,
    x1: CX + cos * INNER_RADIUS,
    y1: CY - sin * INNER_RADIUS,
    x2: CX + cos * OUTER_RADIUS,
    y2: CY - sin * OUTER_RADIUS,
  };
});

/**
 * Discrete bar gauge. Fuel is shown only as lit bars — no needle, no
 * continuous arc, no percentage, and no status words.
 */
export function FuelGauge({ fuel }: FuelGaugeProps) {
  const status = getFuelStatus(fuel);
  const lit = fuelBarCount(fuel);
  const statusLabel =
    status === 'empty' ? ', empty' : status === 'low' ? ', low fuel' : '';

  return (
    <section className={`gauge-card status-${status}`}>
      <span className="gauge-pump-badge">
        <FuelPumpImage size={32} />
      </span>
      <div
        className="gauge-visual"
        role="img"
        aria-label={`Fuel gauge: ${lit} of ${FUEL_BAR_COUNT} bars${statusLabel}.`}
      >
        <svg
          className="gauge-svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          aria-hidden="true"
          focusable="false"
        >
          {BARS.map((bar) => (
            <line
              key={bar.index}
              className={`gauge-bar ${bar.index < lit ? 'is-lit' : ''}`}
              x1={bar.x1}
              y1={bar.y1}
              x2={bar.x2}
              y2={bar.y2}
              strokeWidth="19"
              strokeLinecap="round"
            />
          ))}
        </svg>
      </div>
    </section>
  );
}
