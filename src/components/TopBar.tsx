import { FuelPumpImage } from './FuelPumpImage';

export function TopBar() {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <FuelPumpImage size={30} />
        </span>
        <span className="brand-name">Body Fuel</span>
      </div>
    </header>
  );
}
