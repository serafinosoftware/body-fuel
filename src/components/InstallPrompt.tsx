import type { InstallPromptMode } from '../services/install';
import { CloseIcon, InstallIcon, ShareIcon } from './Icons';

interface InstallPromptProps {
  mode: InstallPromptMode;
  onInstall: () => void;
  onDismiss: () => void;
}

export function InstallPrompt({ mode, onInstall, onDismiss }: InstallPromptProps) {
  return (
    <section className="install-prompt" aria-labelledby="install-prompt-title">
      <div className="install-prompt-head">
        <span className="install-prompt-icon" aria-hidden="true">
          {mode === 'ios' ? <ShareIcon size={21} /> : <InstallIcon size={22} />}
        </span>
        <div className="install-prompt-copy">
          <h2 id="install-prompt-title" className="install-prompt-title">
            Install Body Fuel
          </h2>
          {mode === 'prompt' && (
            <p className="install-prompt-text">
              Add the app to your home screen for full-screen, offline access.
            </p>
          )}
          {mode === 'ios' && (
            <p className="install-prompt-text">Tap Share, then Add to Home Screen.</p>
          )}
          {mode === 'manual' && (
            <p className="install-prompt-text">
              Use your browser menu to install the app or add it to your home screen.
            </p>
          )}
        </div>
        <button
          type="button"
          className="install-prompt-close"
          aria-label="Dismiss install prompt"
          onClick={onDismiss}
        >
          <CloseIcon size={18} />
        </button>
      </div>
      {mode === 'prompt' && (
        <button type="button" className="install-prompt-action" onClick={onInstall}>
          <InstallIcon size={18} />
          Install app
        </button>
      )}
    </section>
  );
}
