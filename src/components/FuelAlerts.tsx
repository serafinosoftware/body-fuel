import type { FuelStatus } from '../domain/types';
import { FuelPumpImage } from './FuelPumpImage';

interface FuelAlertsProps {
  status: FuelStatus;
  onRefuel: () => void;
}

export function FuelAlerts({ status, onRefuel }: FuelAlertsProps) {
  if (status === 'ok') return null;

  if (status === 'empty') {
    return (
      <section className="fuel-alert fuel-alert-empty" role="alert" aria-live="assertive">
        <div className="fuel-alert-hazard" aria-hidden="true" />
        <div className="fuel-alert-main">
          <span className="fuel-alert-icon">
            <FuelPumpImage size={46} />
          </span>
          <div className="fuel-alert-copy">
            <h2>Fuel empty</h2>
            <p>You’re out of fuel.</p>
          </div>
          <button type="button" className="fuel-alert-btn" onClick={onRefuel}>
            Refuel now
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="fuel-alert fuel-alert-low" role="alert" aria-live="assertive">
      <div className="fuel-alert-main">
        <span className="fuel-alert-icon">
          <FuelPumpImage size={46} />
        </span>
        <div className="fuel-alert-copy">
          <h2>Low fuel</h2>
          <p>Refuel soon.</p>
        </div>
        <button type="button" className="fuel-alert-btn" onClick={onRefuel}>
          Fill up
        </button>
      </div>
    </section>
  );
}
