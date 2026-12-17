import { getFuelStatus } from '../domain/fuel';
import { FuelAlerts } from './FuelAlerts';
import { FuelGauge } from './FuelGauge';

interface HomeScreenProps {
  fuel: number;
  onRefuel: () => void;
}

export function HomeScreen({ fuel, onRefuel }: HomeScreenProps) {
  const status = getFuelStatus(fuel);

  return (
    <div className="screen home-screen">
      <h1 className="sr-only">Fuel gauge</h1>
      <FuelGauge fuel={fuel} />
      <FuelAlerts status={status} onRefuel={onRefuel} />
    </div>
  );
}
