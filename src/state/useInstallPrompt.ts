import { useCallback, useEffect, useState } from 'react';
import {
  getInstallMode,
  initInstallCapture,
  promptInstall,
  subscribeInstallMode,
  type InstallMode,
  type InstallPromptMode,
} from '../services/install';

const DISMISS_KEY = 'body-fuel:install-dismissed';

export interface InstallPromptController {
  mode: InstallPromptMode | null;
  install: () => Promise<void>;
  dismiss: () => void;
}

function readDismissed(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function saveDismissed(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage can be blocked (private mode). Dismissal still works in memory.
  }
}

export function useInstallPrompt(): InstallPromptController {
  const [mode, setMode] = useState<InstallMode>(() => {
    initInstallCapture();
    return getInstallMode();
  });
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    initInstallCapture();
    return subscribeInstallMode(() => setMode(getInstallMode()));
  }, []);

  const dismiss = useCallback(() => {
    saveDismissed();
    setDismissed(true);
  }, []);

  const install = useCallback(async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setMode('installed');
    } else if (outcome === 'dismissed') {
      saveDismissed();
      setDismissed(true);
    } else {
      setMode(getInstallMode());
    }
  }, []);

  const visibleMode: InstallPromptMode | null =
    !dismissed && mode !== 'installed' ? mode : null;

  return {
    mode: visibleMode,
    install,
    dismiss,
  };
}
