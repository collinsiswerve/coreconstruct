'use client';

import { useCallback, useEffect, useRef, type RefObject } from 'react';

export function useEntryDialog({ container, errorSummary, identity, saving, error, close }: {
  container: RefObject<HTMLElement | null>; errorSummary: RefObject<HTMLElement | null>;
  identity: string; saving: boolean; error: string; close: () => void;
}) {
  const dirty = useRef(false);
  const latest = useRef({ saving, close });
  latest.current = { saving, close };
  const requestClose = useCallback(() => {
    if (latest.current.saving) return;
    if (dirty.current && !window.confirm('Discard the changes in this entry?')) return;
    latest.current.close();
  }, []);
  const markDirty = useCallback(() => { dirty.current = true; }, []);
  useEffect(() => {
    dirty.current = false;
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const background: { element: HTMLElement; inert: boolean }[] = [];
    let layer = container.current?.closest<HTMLElement>('.modal-backdrop') || null;
    while (layer?.parentElement) {
      for (const sibling of Array.from(layer.parentElement.children)) {
        if (sibling !== layer && sibling instanceof HTMLElement && !['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)) {
          background.push({ element: sibling, inert: sibling.inert }); sibling.inert = true;
        }
      }
      layer = layer.parentElement;
    }
    (container.current?.querySelector<HTMLElement>('form select:not(:disabled), form input:not([type=hidden]):not(:disabled), form textarea:not(:disabled)')
      ?? container.current?.querySelector<HTMLElement>('button:not(:disabled)'))?.focus({ preventScroll: true });
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); requestClose(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from(container.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]') || []).filter(element => element.getClientRects().length);
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
    };
    const beforeLeave = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault(); };
    document.addEventListener('keydown', handle); window.addEventListener('beforeunload', beforeLeave);
    return () => {
      document.body.style.overflow = oldOverflow;
      for (const item of background) item.element.inert = item.inert;
      document.removeEventListener('keydown', handle); window.removeEventListener('beforeunload', beforeLeave);
      if (previous?.isConnected) previous.focus();
    };
  }, [identity, container, requestClose]);
  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error, errorSummary]);
  return { requestClose, markDirty };
}
