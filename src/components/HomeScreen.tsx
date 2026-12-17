import {
  displayActionName,
  getEnabledActions,
  isGoalMet,
  periodLabel,
  periodUnit,
} from '../domain/actions';
import { getFuelStatus } from '../domain/fuel';
import type { FuelAction } from '../domain/types';
import type { FillBurst } from '../state/useBodyFuel';
import { FuelAlerts } from './FuelAlerts';
import { FuelGauge } from './FuelGauge';
import { CheckIcon, PlusIcon } from './Icons';

interface HomeScreenProps {
  fuel: number;
  actions: FuelAction[];
  counts: Record<string, number>;
  fillBurst: FillBurst | null;
  onLogAction: (actionId: string) => void;
  onOpenSetup: () => void;
}

export function HomeScreen({
  fuel,
  actions,
  counts,
  fillBurst,
  onLogAction,
  onOpenSetup,
}: HomeScreenProps) {
  const status = getFuelStatus(fuel);
  const enabledActions = getEnabledActions(actions);

  const focusFillActions = () => {
    const section = document.getElementById('fill-actions');
    if (!section) return;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      section.querySelector<HTMLButtonElement>('.log-button')?.focus({ preventScroll: true });
    }, 450);
  };

  return (
    <div className="screen home-screen">
      <h1 className="sr-only">Fuel gauge</h1>
      <FuelGauge fuel={fuel} fillBurst={fillBurst} />

      <FuelAlerts status={status} onRefuel={focusFillActions} />

      <section id="fill-actions" className="fill-section" aria-labelledby="fill-heading">
        <div className="section-heading-row">
          <h2 id="fill-heading" className="section-heading">
            Fill up
          </h2>
          <span className="section-hint">Tap to refuel</span>
        </div>

        {enabledActions.length === 0 ? (
          <div className="empty-actions-card">
            <p>No actions enabled.</p>
            <button type="button" className="secondary-button" onClick={onOpenSetup}>
              Open Setup
            </button>
          </div>
        ) : (
          <ul className="action-list">
            {enabledActions.map((action) => {
              const count = counts[action.id] ?? 0;
              const met = isGoalMet(count, action.target);
              const name = displayActionName(action);
              const unit = periodUnit(action.period);
              return (
                <li key={action.id}>
                  <button
                    type="button"
                    className={`log-button ${met ? 'is-met' : ''}`}
                    onClick={() => onLogAction(action.id)}
                    aria-label={`Log ${name}. ${count} of ${action.target} ${periodLabel(
                      action.period,
                    )}. Adds ${action.fuel}% fuel.`}
                  >
                    <span className="action-icon" aria-hidden="true">
                      {action.icon}
                    </span>
                    <span className="action-text">
                      <span className="action-name">{name}</span>
                      <span className="action-meta">
                        <span className="action-progress">
                          {count}/{action.target} {periodLabel(action.period)}
                        </span>
                        <span className="action-meta-sep" aria-hidden="true">
                          ·
                        </span>
                        <span>+{action.fuel}%</span>
                        {met && (
                          <span className="action-met" aria-label={`Minimum met for this ${unit}`}>
                            <CheckIcon size={15} />
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="action-add" aria-hidden="true">
                      <PlusIcon size={21} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="drain-note">Fuel drains about 18% a day.</p>
    </div>
  );
}
