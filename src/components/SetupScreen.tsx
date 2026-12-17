import { useEffect, useRef, useState } from 'react';
import {
  canAddAction,
  detectPreset,
  displayActionName,
  periodUnit,
  type ActionPatch,
} from '../domain/actions';
import {
  MAX_ACTION_TARGET,
  PRESET_META,
} from '../domain/constants';
import type {
  AlertPermission,
  FuelAction,
  PresetId,
  Settings,
} from '../domain/types';
import { IconPicker } from './IconPicker';
import {
  BellIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  TrashIcon,
} from './Icons';
import { Switch } from './Switch';

interface SetupScreenProps {
  actions: FuelAction[];
  settings: Settings;
  permission: AlertPermission;
  onSelectPreset: (preset: PresetId) => void;
  onUpdateAction: (actionId: string, patch: ActionPatch) => void;
  onAddAction: () => void;
  onRemoveAction: (actionId: string) => void;
  onSetTone: (enabled: boolean) => void;
  onSetNotifications: (enabled: boolean) => Promise<AlertPermission>;
  onTestWarning: () => void;
  onPreview: (level: number) => void;
  onReset: () => void;
  onRestoreSample: () => void;
}

type DataAction = 'fresh' | 'sample';

function notificationStatus(permission: AlertPermission, enabled: boolean): string {
  if (permission === 'unsupported') return 'Not supported on this browser';
  if (permission === 'denied') return 'Blocked in browser settings';
  return enabled && permission === 'granted' ? 'On' : 'Off';
}

export function SetupScreen({
  actions,
  settings,
  permission,
  onSelectPreset,
  onUpdateAction,
  onAddAction,
  onRemoveAction,
  onSetTone,
  onSetNotifications,
  onTestWarning,
  onPreview,
  onReset,
  onRestoreSample,
}: SetupScreenProps) {
  const [pickerActionId, setPickerActionId] = useState<string | null>(null);
  const [confirmingData, setConfirmingData] = useState<DataAction | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
    },
    [],
  );

  const selectedPreset = detectPreset(actions);
  const enabledCount = actions.filter((action) => action.enabled).length;
  const pickerAction = actions.find((action) => action.id === pickerActionId) ?? null;
  const canAdd = canAddAction(actions);
  const notificationsActive =
    settings.notificationsEnabled && permission === 'granted';
  const notificationDisabled = permission === 'unsupported' || permission === 'denied';

  const runDataAction = (kind: DataAction) => {
    if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = null;
    setConfirmingData(null);
    if (kind === 'fresh') onReset();
    else onRestoreSample();
  };

  const requestDataAction = (kind: DataAction) => {
    if (confirmingData === kind) {
      runDataAction(kind);
      return;
    }
    setConfirmingData(kind);
    if (confirmTimerRef.current !== null) window.clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = window.setTimeout(() => {
      setConfirmingData(null);
      confirmTimerRef.current = null;
    }, 3500);
  };

  return (
    <div className="screen setup-screen">
      <header className="screen-head">
        <p className="eyebrow">Customize</p>
        <h1 className="screen-title">Setup</h1>
      </header>

      <section aria-labelledby="presets-heading">
        <div className="section-heading-row">
          <h2 id="presets-heading" className="section-heading">
            Presets
          </h2>
        </div>
        <div className="preset-grid">
          {(Object.keys(PRESET_META) as PresetId[]).map((preset) => {
            const meta = PRESET_META[preset];
            const selected = selectedPreset === preset;
            return (
              <button
                key={preset}
                type="button"
                className={`preset-card ${selected ? 'is-active' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelectPreset(preset)}
              >
                <span className="preset-radio" aria-hidden="true">
                  {selected && <CheckIcon size={15} strokeWidth={2.6} />}
                </span>
                <span className="preset-copy">
                  <span className="preset-name">{meta.name}</span>
                  <span className="preset-summary">{meta.summary}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="actions-heading">
        <div className="section-heading-row">
          <h2 id="actions-heading" className="section-heading">
            Actions
          </h2>
          <span className="section-hint">{enabledCount} active</span>
        </div>
        <ul className="action-config-list">
          {actions.map((action) => {
            const name = displayActionName(action);
            const unit = periodUnit(action.period);
            return (
              <li
                key={action.id}
                className={`action-config-card ${action.enabled ? '' : 'is-disabled'}`}
              >
                <div className="action-config-top">
                  <button
                    type="button"
                    className="action-icon-button"
                    aria-label={`Change icon for ${name}`}
                    onClick={() => setPickerActionId(action.id)}
                  >
                    <span aria-hidden="true">{action.icon}</span>
                  </button>
                  <input
                    className="action-name-input"
                    value={action.name}
                    maxLength={36}
                    spellCheck={false}
                    aria-label={`Name for ${name}`}
                    onChange={(event) =>
                      onUpdateAction(action.id, { name: event.target.value })
                    }
                    onBlur={() => {
                      if (action.name.trim().length === 0) {
                        onUpdateAction(action.id, { name: 'Untitled action' });
                      }
                    }}
                  />
                  <Switch
                    checked={action.enabled}
                    onChange={(next) => onUpdateAction(action.id, { enabled: next })}
                    label={`${name} enabled`}
                  />
                  {action.kind === 'custom' && (
                    <button
                      type="button"
                      className="delete-button"
                      aria-label={`Delete ${name}`}
                      onClick={() => onRemoveAction(action.id)}
                    >
                      <TrashIcon size={19} />
                    </button>
                  )}
                </div>

                <div className="action-config-controls">
                  <div
                    className="segmented mini-seg"
                    role="group"
                    aria-label={`${name} period`}
                  >
                    <button
                      type="button"
                      className={`segment-button ${action.period === 'daily' ? 'is-active' : ''}`}
                      aria-pressed={action.period === 'daily'}
                      onClick={() => onUpdateAction(action.id, { period: 'daily' })}
                    >
                      Daily
                    </button>
                    <button
                      type="button"
                      className={`segment-button ${action.period === 'weekly' ? 'is-active' : ''}`}
                      aria-pressed={action.period === 'weekly'}
                      onClick={() => onUpdateAction(action.id, { period: 'weekly' })}
                    >
                      Weekly
                    </button>
                  </div>

                  <div className="stepper" role="group" aria-label={`Minimum times per ${unit}`}>
                    <button
                      type="button"
                      className="stepper-button"
                      aria-label={`Decrease ${name} minimum`}
                      disabled={action.target <= 1}
                      onClick={() =>
                        onUpdateAction(action.id, { target: action.target - 1 })
                      }
                    >
                      <MinusIcon size={17} />
                    </button>
                    <span className="stepper-value">
                      {action.target}
                      <span className="stepper-unit">×/{unit}</span>
                    </span>
                    <button
                      type="button"
                      className="stepper-button"
                      aria-label={`Increase ${name} minimum`}
                      disabled={action.target >= MAX_ACTION_TARGET}
                      onClick={() =>
                        onUpdateAction(action.id, { target: action.target + 1 })
                      }
                    >
                      <PlusIcon size={17} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          className="add-action-button"
          onClick={onAddAction}
          disabled={!canAdd}
        >
          <PlusIcon size={19} />
          {canAdd ? 'Add action' : 'Action limit reached'}
        </button>
      </section>

      <section aria-labelledby="alerts-heading">
        <div className="section-heading-row">
          <h2 id="alerts-heading" className="section-heading">
            Alerts
          </h2>
        </div>
        <div className="settings-card">
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-title">Push notifications</span>
              <span className="setting-sub">
                {notificationStatus(permission, settings.notificationsEnabled)}
              </span>
            </div>
            <Switch
              checked={notificationsActive}
              disabled={notificationDisabled}
              onChange={(next) => {
                void onSetNotifications(next);
              }}
              label="Push notifications"
            />
          </div>
          <div className="setting-row">
            <div className="setting-copy">
              <span className="setting-title">Warning tone</span>
              <span className="setting-sub">{settings.toneEnabled ? 'On' : 'Off'}</span>
            </div>
            <Switch
              checked={settings.toneEnabled}
              onChange={onSetTone}
              label="Warning tone"
            />
          </div>
          <button type="button" className="secondary-button test-button" onClick={onTestWarning}>
            <BellIcon size={18} />
            Test warning
          </button>
        </div>
      </section>

      <section aria-labelledby="preview-heading">
        <div className="section-heading-row">
          <h2 id="preview-heading" className="section-heading">
            Preview
          </h2>
        </div>
        <div className="preview-card">
          <button
            type="button"
            className="preview-button"
            onClick={() => onPreview(15)}
          >
            <span className="preview-dot preview-dot-low" aria-hidden="true" />
            Low fuel
          </button>
          <button
            type="button"
            className="preview-button"
            onClick={() => onPreview(0)}
          >
            <span className="preview-dot preview-dot-empty" aria-hidden="true" />
            Empty
          </button>
          <button
            type="button"
            className="preview-button"
            onClick={() => onPreview(100)}
          >
            <span className="preview-dot preview-dot-full" aria-hidden="true" />
            Full tank
          </button>
        </div>
      </section>

      <section aria-labelledby="data-heading">
        <div className="section-heading-row">
          <h2 id="data-heading" className="section-heading">
            Data
          </h2>
        </div>
        <div className="settings-card">
          <p className="setting-sub data-note">Saved on this device.</p>
          <button
            type="button"
            className={`data-button ${confirmingData === 'fresh' ? 'is-confirming' : ''}`}
            onClick={() => requestDataAction('fresh')}
          >
            {confirmingData === 'fresh' ? 'Tap again to confirm' : 'Start fresh'}
          </button>
          <button
            type="button"
            className={`data-button ${confirmingData === 'sample' ? 'is-confirming' : ''}`}
            onClick={() => requestDataAction('sample')}
          >
            {confirmingData === 'sample' ? 'Tap again to confirm' : 'Restore sample'}
          </button>
        </div>
      </section>

      <IconPicker
        open={pickerAction !== null}
        currentIcon={pickerAction?.icon ?? ''}
        title={pickerAction ? displayActionName(pickerAction) : ''}
        onPick={(icon) => {
          if (pickerAction) onUpdateAction(pickerAction.id, { icon });
          setPickerActionId(null);
        }}
        onClose={() => setPickerActionId(null)}
      />
    </div>
  );
}
