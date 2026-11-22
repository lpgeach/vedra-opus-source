import { useState } from 'react';
import type { PowerPointReport, PowerPointReportItem } from '../../shared/ipc';
import { t } from '../../shared/strings';
import { takeFocus } from './dialog-focus';

/**
 * What a PowerPoint import could not bring across exactly as it was
 * (docs/briefs/P11.1-pptx-import.md): shown once the new project is open, and
 * copied as text for the author's notes.
 */

const outcomeWords = (outcome: PowerPointReportItem['outcome']) =>
  outcome === 'approximated'
    ? t('importReport.approximated')
    : outcome === 'placeholder'
      ? t('importReport.placeholder')
      : t('importReport.skipped');

const where = (item: PowerPointReportItem) =>
  item.slide === null ? t('importReport.deck') : t('importReport.slide', { n: item.slide });

export function reportText(report: PowerPointReport): string {
  return report
    .map((item) => `${where(item)}: ${outcomeWords(item.outcome)}: ${item.what}.`)
    .join('\n');
}

export function ImportReport({
  report,
  onClose,
}: {
  report: PowerPointReport;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog import-report"
        ref={takeFocus}
        tabIndex={-1}
        role="dialog"
        aria-label={t('importReport.title')}
        data-testid="import-report"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2>{t('importReport.title')}</h2>
        <p role="status">
          {report.length === 0
            ? t('importReport.allCame')
            : report.length === 1
              ? t('importReport.one')
              : t('importReport.many', { count: report.length })}
        </p>
        {report.length > 0 && (
          <ul className="import-report-list">
            {report.map((item, index) => (
              <li key={index} data-testid="import-report-item">
                <span className="import-report-where">{where(item)}</span>
                <span className="import-report-outcome">{outcomeWords(item.outcome)}</span>
                <span>{item.what}.</span>
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-actions">
          {report.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void window.vedraopus.clipboard
                  .write(reportText(report))
                  .then(() => setCopied(true));
              }}
            >
              {copied ? t('importReport.copied') : t('importReport.copy')}
            </button>
          )}
          <button type="button" onClick={onClose}>
            {t('importReport.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
