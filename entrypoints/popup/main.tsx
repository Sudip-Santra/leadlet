import '@/assets/styles/globals.css';
import { useEffect, useState, type ComponentType } from 'react';
import { mount } from '@/lib/mount';
import './early';
import { CaptureShell, PopupFrame } from './Shell';

// Chrome shows the popup once this page has loaded and painted. So the first paint comes from a small
// chunk (frame + scanning skeleton). The tab lookup and quick scan start right away (early.ts), and
// the form, database and ranking code starts loading now, in parallel.
const appModule = import('./App');

/**
 * Shows the skeleton until the rest of the popup has loaded. Plain state rather than lazy/Suspense:
 * React holds back Suspense content for ~300 ms after a fallback, which made the swap feel slow.
 */
function Popup() {
  const [App, setApp] = useState<ComponentType | null>(null);
  useEffect(() => {
    void appModule.then((m) => setApp(() => m.App));
  }, []);
  return App ? (
    <App />
  ) : (
    <PopupFrame>
      <CaptureShell />
    </PopupFrame>
  );
}

mount(Popup);
