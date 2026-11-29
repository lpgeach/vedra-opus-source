import { useEffect } from 'react';
import { THEMES, UPDATE_CHANNELS } from '../../shared/settings';
import type { ThemeChoice, UpdateChannel } from '../../shared/settings';
import { t } from '../../shared/strings';
import { ui, useSettings } from '../ui-store';
import { takeFocus } from './dialog-focus';

const THEME_LABELS: Record<ThemeChoice, string> = {
  system: t('settings.themeSystem'),
  light: t('settings.themeLight'),
  dark: t('settings.themeDark'),
};

const CHANNEL_LABELS: Record<UpdateChannel, string> = {
  stable: t('settings.channelStable'),
  beta: t('settings.channelBeta'),
};

/**
 * Settings… (docs/briefs/B20-file-panel.md): the app's own settings in one window. Appearance,
 * updates and crash reports; each change saved at once. Updates and crash reports belong to main,
 * which also shows them in the Help menu, so they are read again as the window opens.
 */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { theme, updates, keepCrashReports } = useSettings();
  useEffect(() => {
    void ui.refreshMainsOwn();
  }, []);
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog settings-dialog"
        ref={takeFocus}
        tabIndex={-1}
        role="dialog"
        aria-label={t('settings.title')}
        data-testid="settings-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2>{t('settings.title')}</h2>

        <fieldset>
          <legend>{t('settings.appearance')}</legend>
          <div role="radiogroup" aria-label={t('settings.theme')}>
            {THEMES.map((choice) => (
              <label key={choice}>
                <input
                  type="radio"
                  name="settings-theme"
                  checked={theme === choice}
                  onChange={() => ui.setTheme(choice)}
                />
                {THEME_LABELS[choice]}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>{t('settings.updates')}</legend>
          <label>
            <input
              type="checkbox"
              checked={updates.automatic}
              aria-describedby="settings-updates-note"
              onChange={(event) =>
                void ui.setUpdates({ ...updates, automatic: event.target.checked })
              }
            />
            {t('settings.updatesAutomatic')}
          </label>
          <p className="muted settings-note" id="settings-updates-note">
            {t('settings.updatesAutomaticNote')}
          </p>
          <div role="radiogroup" aria-label={t('settings.channel')}>
            {UPDATE_CHANNELS.map((channel) => (
              <label key={channel}>
                <input
                  type="radio"
                  name="settings-channel"
                  checked={updates.channel === channel}
                  onChange={() => void ui.setUpdates({ ...updates, channel })}
                />
                {CHANNEL_LABELS[channel]}
              </label>
            ))}
          </div>
          <button onClick={() => void window.vedraopus.app.checkForUpdates()}>
            {t('settings.checkNow')}
          </button>
        </fieldset>

        <fieldset>
          <legend>{t('settings.crashReports')}</legend>
          <label>
            <input
              type="checkbox"
              checked={keepCrashReports}
              aria-describedby="settings-crash-note"
              onChange={(event) => void ui.setKeepCrashReports(event.target.checked)}
            />
            {t('settings.keepCrashReports')}
          </label>
          <p className="muted settings-note" id="settings-crash-note">
            {t('settings.crashReportsNote')}
          </p>
          <button onClick={() => void window.vedraopus.app.showCrashReports()}>
            {t('settings.showCrashReports')}
          </button>
        </fieldset>

        <div className="dialog-actions">
          <button onClick={onClose}>{t('settings.close')}</button>
        </div>
      </div>
    </div>
  );
}
