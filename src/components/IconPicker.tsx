import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ACTION_ICON_CHOICES } from '../domain/constants';
import { CloseIcon } from './Icons';

interface IconPickerProps {
  open: boolean;
  currentIcon: string;
  title: string;
  onPick: (icon: string) => void;
  onClose: () => void;
}

export function IconPicker({ open, currentIcon, title, onPick, onClose }: IconPickerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="sheet-overlay" role="presentation" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Pick an icon for ${title}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 className="sheet-title">Pick an icon</h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-button"
            aria-label="Close icon picker"
            onClick={onClose}
          >
            <CloseIcon size={22} />
          </button>
        </div>
        <div className="icon-grid">
          {ACTION_ICON_CHOICES.map((icon) => {
            const selected = icon === currentIcon;
            return (
              <button
                key={icon}
                type="button"
                className={`icon-choice ${selected ? 'is-selected' : ''}`}
                aria-label={`Use ${icon} icon`}
                aria-pressed={selected}
                onClick={() => onPick(icon)}
              >
                <span aria-hidden="true">{icon}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
