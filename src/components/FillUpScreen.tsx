import {
  displayActionName,
  getEnabledActions,
  isGoalMet,
  periodLabel,
  periodUnit,
} from '../domain/actions';
import type { FuelAction } from '../domain/types';
import type { FillBurst } from '../state/useBodyFuel';
import { CheckIcon, PlusIcon } from './Icons';

interface FillUpScreenProps {
  actions: FuelAction[];
  counts: Record<string, number>;
  fillBurst: FillBurst | null;
  onLogAction: (actionId: string) => void;
  onOpenSetup: () => void;
}

export function FillUpScreen({
  actions,
  counts,
  fillBurst,
  onLogAction,
  onOpenSetup,
}: FillUpScreenProps) {
  const enabledActions = getEnabledActions(actions);

  return (
    <div className="screen fill-screen">
      <header className="screen-head fill-head">
        <h1 className="screen-title">Fill up</h1>
        <span className="section-hint">Tap to refuel</span>
      </header>

      {fillBurst && (
        <div key={fillBurst.key} className="fill-toast" role="status" aria-live="polite">
          {fillBurst.label}
        </div>
      )}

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
                  )} completed.`}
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
                      {met && (
                        <span className="action-met" aria-label={`Target met for this ${unit}`}>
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
    </div>
  );
}
