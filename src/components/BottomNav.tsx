import type { TabId } from '../domain/types';
import { ChartIcon, FillUpIcon, GaugeIcon, SlidersIcon } from './Icons';

interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; Icon: typeof GaugeIcon }> = [
  { id: 'gauge', label: 'Gauge', Icon: GaugeIcon },
  { id: 'fillup', label: 'Fill up', Icon: FillUpIcon },
  { id: 'report', label: 'Report', Icon: ChartIcon },
  { id: 'setup', label: 'Setup', Icon: SlidersIcon },
];

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-nav-inner">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              className={`nav-tab ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onChange(id)}
            >
              <span className="nav-icon-wrap">
                <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} />
              </span>
              <span className="nav-label">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
