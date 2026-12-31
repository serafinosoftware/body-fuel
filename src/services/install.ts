export type InstallMode = 'installed' | 'prompt' | 'ios' | 'manual';
export type InstallPromptMode = Exclude<InstallMode, 'installed'>;
export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface InstallEnvironment {
  standalone: boolean;
  hasDeferredPrompt: boolean;
  ios: boolean;
}

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function emitInstallMode(): void {
  for (const listener of listeners) listener();
}

function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  ) {
    return true;
  }
  return (
    typeof navigator !== 'undefined' &&
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIosUserAgent(
  userAgent: string,
  platform = '',
  maxTouchPoints = 0,
): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  // iPadOS reports itself as a Mac with touch support.
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

export function classifyInstallMode({
  standalone,
  hasDeferredPrompt,
  ios,
}: InstallEnvironment): InstallMode {
  if (standalone) return 'installed';
  if (hasDeferredPrompt) return 'prompt';
  if (ios) return 'ios';
  return 'manual';
}

/** Start listening for browser install lifecycle events. Safe to call repeatedly. */
export function initInstallCapture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  installed = isStandaloneDisplay();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    installed = false;
    emitInstallMode();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    emitInstallMode();
  });

  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(display-mode: standalone)');
    media.addEventListener?.('change', (event) => {
      if (event.matches) {
        deferredPrompt = null;
        installed = true;
        emitInstallMode();
      }
    });
  }
}

export function getInstallMode(): InstallMode {
  const ios =
    typeof navigator !== 'undefined' &&
    isIosUserAgent(
      navigator.userAgent ?? '',
      navigator.platform ?? '',
      navigator.maxTouchPoints ?? 0,
    );

  return classifyInstallMode({
    standalone: installed || isStandaloneDisplay(),
    hasDeferredPrompt: deferredPrompt !== null,
    ios,
  });
}

export function subscribeInstallMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Open the browser's native install prompt if one has been captured. */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferredPrompt;
  if (!event) return 'unavailable';

  deferredPrompt = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === 'accepted') {
      installed = true;
    }
    emitInstallMode();
    return choice.outcome;
  } catch {
    emitInstallMode();
    return 'unavailable';
  }
}
