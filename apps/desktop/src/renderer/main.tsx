import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadSettings } from './ui-store';
import '@fontsource/inter/400.css';
import '@fontsource/inter/400-italic.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/700-italic.css';
import './index.css';

// The layout is read before the first render so the editor never appears in
// the default arrangement and then jumps to the remembered one. If settings
// cannot be read the defaults stand, and the app starts all the same.
void loadSettings()
  .catch((error: unknown) => console.error('Could not load settings:', error))
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
