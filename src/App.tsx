import { useEffect, useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { BottomNav } from './components/BottomNav';
import { FillUpScreen } from './components/FillUpScreen';
import { HomeScreen } from './components/HomeScreen';
import { ReportScreen } from './components/ReportScreen';
import { SetupScreen } from './components/SetupScreen';
import { TopBar } from './components/TopBar';
import { countAllForCurrentPeriods } from './domain/actions';
import { buildReport } from './domain/report';
import type { ReportRange, TabId } from './domain/types';
import { useBodyFuel } from './state/useBodyFuel';
import { useInstallPrompt } from './state/useInstallPrompt';

export default function App() {
  const controller = useBodyFuel();
  const installPrompt = useInstallPrompt();
  const { state } = controller;
  const now = state.lastUpdated;

  const [tab, setTab] = useState<TabId>('gauge');
  const [reportRange, setReportRange] = useState<ReportRange>(7);
  const [shaking, setShaking] = useState(false);

  const counts = useMemo(
    () => countAllForCurrentPeriods(state.actions, state.logs, now),
    [state.actions, state.logs, now],
  );

  const report = useMemo(
    () => buildReport(state, reportRange, now),
    [state, reportRange, now],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [tab]);

  useEffect(() => {
    if (controller.emptyPulse === 0) return;
    setShaking(false);
    const frame = window.requestAnimationFrame(() => setShaking(true));
    const timer = window.setTimeout(() => setShaking(false), 760);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [controller.emptyPulse]);

  const handlePreview = (level: number) => {
    controller.previewFuel(level);
    setTab('gauge');
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className={`app-shell ${shaking ? 'is-shaking' : ''}`}>
        <TopBar />
        <main id="main-content" className="app-main">
          {tab === 'gauge' && (
            <HomeScreen
              fuel={controller.displayFuel}
              onRefuel={() => setTab('fillup')}
              installMode={installPrompt.mode}
              onInstall={() => {
                void installPrompt.install();
              }}
              onDismissInstall={installPrompt.dismiss}
            />
          )}

          {tab === 'fillup' && (
            <FillUpScreen
              actions={state.actions}
              counts={counts}
              fillBurst={controller.fillBurst}
              onLogAction={controller.logAction}
              onOpenSetup={() => setTab('setup')}
            />
          )}

          {tab === 'report' && (
            <ReportScreen
              report={report}
              range={reportRange}
              onRangeChange={setReportRange}
            />
          )}

          {tab === 'setup' && (
            <SetupScreen
              actions={state.actions}
              settings={state.settings}
              permission={controller.notificationPermission}
              onSelectPreset={controller.selectPreset}
              onUpdateAction={controller.updateAction}
              onAddAction={controller.addAction}
              onRemoveAction={controller.removeAction}
              onSetTone={controller.setToneEnabled}
              onSetNotifications={controller.setNotificationsEnabled}
              onTestWarning={controller.testWarning}
              onPreview={handlePreview}
              onReset={controller.resetAll}
              onRestoreSample={controller.restoreSample}
            />
          )}
        </main>
        <BottomNav active={tab} onChange={setTab} />
      </div>
      {controller.emptyPulse > 0 && (
        <div key={controller.emptyPulse} className="empty-flash" aria-hidden="true" />
      )}
      <Analytics />
    </>
  );
}
