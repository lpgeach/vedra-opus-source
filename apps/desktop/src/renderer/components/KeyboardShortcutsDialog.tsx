import { canonicalKeys, SHORTCUT_GROUPS, showKeys } from '../../shared/shortcuts';
import { t } from '../../shared/strings';
import { takeFocus } from './dialog-focus';
import { IS_MAC, KEYS_PLATFORM } from './MenuPanel';

/**
 * Help → Keyboard Shortcuts (docs/briefs/B34-keyboard-shortcuts.md): every shortcut in the
 * editor, by where it works, written as this computer writes them.
 */
export function KeyboardShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog shortcuts-dialog"
        ref={takeFocus}
        tabIndex={-1}
        role="dialog"
        aria-label={t('shortcuts.title')}
        data-testid="shortcuts-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2>{t('shortcuts.title')}</h2>
        <div className="shortcuts-body">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h3>{group.title}</h3>
              <table className="shortcuts-table">
                <tbody>
                  {group.entries
                    .filter((entry) => entry.keys(KEYS_PLATFORM).length > 0)
                    .map((entry) => (
                      <tr key={entry.label} data-testid="shortcut">
                        <th scope="row">{entry.label}</th>
                        <td>
                          {entry.keys(KEYS_PLATFORM).map((keys, index) => (
                            <span key={keys}>
                              {index > 0 && <span className="muted"> {t('shortcuts.or')} </span>}
                              <kbd data-keys={canonicalKeys(keys, IS_MAC)}>
                                {showKeys(keys, IS_MAC)}
                              </kbd>
                            </span>
                          ))}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        <div className="dialog-actions">
          <button onClick={onClose}>{t('shortcuts.close')}</button>
        </div>
      </div>
    </div>
  );
}
