import { useEffect, useState } from 'react';
import type { VersionInfo } from '../../shared/ipc';
import { t } from '../../shared/strings';
import { editor } from '../project-store';
import { takeFocus } from './dialog-focus';

/** When a version was saved, as people say it: "Today, 14:32" or "28 Nov 2026, 09:10". */
function savedWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return t('versions.today', { time });
  const day = date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${day}, ${time}`;
}

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * File → Version History… (docs/briefs/B42-version-history.md): the open project's kept saves,
 * newest first; Open a Copy opens one as a new, unsaved project.
 */
export function VersionHistoryDialog({ onClose }: { onClose: () => void }) {
  const [versions, setVersions] = useState<VersionInfo[] | null>(null);
  useEffect(() => {
    void window.vedraopus.versions.list().then(setVersions);
  }, []);
  const open = async (id: string) => {
    if (await editor.openVersion(id)) onClose();
  };
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog versions-dialog"
        ref={takeFocus}
        tabIndex={-1}
        role="dialog"
        aria-label={t('versions.title')}
        data-testid="versions-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2>{t('versions.title')}</h2>
        <p className="muted">{t('versions.where')}</p>
        {versions?.length === 0 && <p>{t('versions.none')}</p>}
        {versions && versions.length > 0 && (
          <>
            <ol className="versions-list">
              {versions.map((version) => (
                <li key={version.id}>
                  <span>
                    <strong>{savedWhen(version.savedAt)}</strong>
                    <span className="muted"> · {size(version.byteLength)}</span>
                  </span>
                  <button
                    aria-label={`${t('versions.open')}: ${savedWhen(version.savedAt)}`}
                    onClick={() => void open(version.id)}
                  >
                    {t('versions.open')}
                  </button>
                </li>
              ))}
            </ol>
            <p className="muted">{t('versions.openHint')}</p>
          </>
        )}
        <div className="dialog-actions">
          <button onClick={onClose}>{t('versions.close')}</button>
        </div>
      </div>
    </div>
  );
}
