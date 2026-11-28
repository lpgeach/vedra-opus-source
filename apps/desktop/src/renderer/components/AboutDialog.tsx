import { useEffect, useState } from 'react';
import type { AppInfo } from '../../shared/ipc';
import { t } from '../../shared/strings';
import { BrandLockup } from './BrandLockup';
import { takeFocus } from './dialog-focus';

/**
 * Help → About Vedra Opus (docs/briefs/B45-brand-help-about.md): the logo then the name, the
 * version and the computer, details to copy for a bug report, the licence, what Vedra Opus
 * collects (nothing), and links to the help, feedback, donating and the notices.
 */
export function AboutDialog({
  onClose,
  onShowNotices,
}: {
  onClose: () => void;
  onShowNotices: () => void;
}) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    void window.vedraopus.app.getInfo().then(setInfo);
  }, []);
  const details = info
    ? [
        `Vedra Opus ${info.version}`,
        info.system,
        `Electron ${info.electron}, Chromium ${info.chrome}`,
      ].join('\n')
    : '';
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog about-dialog"
        ref={takeFocus}
        tabIndex={-1}
        role="dialog"
        aria-label={t('about.title')}
        data-testid="about-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2 className="about-logo">
          <BrandLockup size="medium" />
        </h2>
        {info && (
          <p className="about-version" data-testid="about-version">
            {t('about.version', { version: info.version })}
            <br />
            <span className="muted">{info.system}</span>
          </p>
        )}
        <button
          disabled={!info}
          onClick={() => {
            void window.vedraopus.clipboard.write(details).then(() => setCopied(true));
          }}
        >
          {copied ? t('about.copied') : t('about.copy')}
        </button>
        <p>{t('about.licence')}</p>
        <p className="muted">{t('about.privacy')}</p>
        <nav className="about-links" aria-label={t('about.links')}>
          <button onClick={() => void window.vedraopus.app.openHelp()}>{t('about.help')}</button>
          <button onClick={() => void window.vedraopus.app.sendFeedback()}>
            {t('about.feedback')}
          </button>
          <button onClick={() => void window.vedraopus.app.donate()}>{t('about.donate')}</button>
          <button onClick={() => void window.vedraopus.app.openSource()}>
            {t('about.source')}
          </button>
          <button
            onClick={() => {
              onClose();
              onShowNotices();
            }}
          >
            {t('about.notices')}
          </button>
        </nav>
        <div className="dialog-actions">
          <button onClick={onClose}>{t('about.close')}</button>
        </div>
      </div>
    </div>
  );
}
