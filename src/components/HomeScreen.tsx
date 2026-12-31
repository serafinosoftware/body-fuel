import { getFuelStatus } from '../domain/fuel';
import type { InstallPromptMode } from '../services/install';
import { FuelAlerts } from './FuelAlerts';
import { FuelGauge } from './FuelGauge';
import { InstallPrompt } from './InstallPrompt';

interface HomeScreenProps {
  fuel: number;
  onRefuel: () => void;
  installMode: InstallPromptMode | null;
  onInstall: () => void;
  onDismissInstall: () => void;
}

export function HomeScreen({
  fuel,
  onRefuel,
  installMode,
  onInstall,
  onDismissInstall,
}: HomeScreenProps) {
  const status = getFuelStatus(fuel);

  return (
    <div className="screen home-screen">
      <h1 className="sr-only">Fuel gauge</h1>
      <FuelGauge fuel={fuel} />
      <FuelAlerts status={status} onRefuel={onRefuel} />
      {installMode && (
        <InstallPrompt
          mode={installMode}
          onInstall={onInstall}
          onDismiss={onDismissInstall}
        />
      )}
    </div>
  );
}
