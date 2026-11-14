import { useEffect, useState } from 'react';
import { FORMAT_VERSION } from '@eloquent/model';
import type { AppInfo } from '../shared/ipc';

/** Placeholder shell. The real editor layout arrives in P2.1. */
export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    void window.eloquent.app.getInfo().then(setInfo);
  }, []);

  return (
    <main className="welcome">
      <h1>Eloquent</h1>
      <p>eLearning authoring for Linux, macOS and Windows.</p>
      <p className="welcome__meta" data-testid="app-info">
        {info
          ? `Version ${info.version} · ${info.platform} · project format ${FORMAT_VERSION}`
          : 'Starting…'}
      </p>
    </main>
  );
}
