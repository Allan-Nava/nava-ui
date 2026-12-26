// Toasts: what navaUI.toast() does for plain HTML, as a provider and a hook. The provider holds
// the live region, so it is in the page before the first message: a region added together with
// its first message is often not announced. The close button has no data-nv-dismiss on purpose:
// nava-ui.js, if loaded, would remove a node that belongs to React.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cx, MARKS } from './simple.js';

export type ToastOptions = {
  tone?: keyof typeof MARKS;
  title?: ReactNode;
  /** Milliseconds before it goes away; 0 keeps it until it is dismissed. Default 5000. */
  timeout?: number;
  /** The name of the close button. Default "Dismiss". */
  dismissLabel?: string;
};

export type ToastApi = {
  /** Shows a toast and returns its id. */
  toast: (message: ReactNode, options?: ToastOptions) => number;
  /** Removes the toast with that id, if it is still there. */
  dismiss: (id: number) => void;
};

type Entry = ToastOptions & { id: number; message: ReactNode };

const LEAVING = 220; // as in nava-ui.js: the time of the kit's leaving transition

const ToastContext = createContext<ToastApi | null>(null);

/** Put it once, around the app: it renders the children and the region the toasts appear in. */
export function ToastProvider({ children }: { children?: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [leaving, setLeaving] = useState<readonly number[]>([]);
  const nextId = useRef(1);

  const toast = useCallback((message: ReactNode, options: ToastOptions = {}) => {
    const id = nextId.current++;
    setEntries((all) => [...all, { ...options, id, message }]);
    return id;
  }, []);

  const dismiss = useCallback((id: number) => {
    setLeaving((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }, []);

  const remove = useCallback((id: number) => {
    setEntries((all) => all.filter((entry) => entry.id !== id));
    setLeaving((ids) => ids.filter((other) => other !== id));
  }, []);

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="nv-toasts" role="status" aria-live="polite">
        {entries.map((entry) => (
          <Toast key={entry.id} entry={entry} leaving={leaving.includes(entry.id)} onDismiss={dismiss} onGone={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** The way to show a toast from any component inside a ToastProvider. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast() needs a <ToastProvider> around the component');
  return api;
}

type ToastProps = { entry: Entry; leaving: boolean; onDismiss: (id: number) => void; onGone: (id: number) => void };

function Toast({ entry, leaving, onDismiss, onGone }: ToastProps) {
  const { id, message, title, tone = 'info', timeout = 5000, dismissLabel = 'Dismiss' } = entry;
  // The timer stops while the pointer or the focus is on the toast, so nobody loses a message
  // they are reading, and starts again from the beginning when both have left.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;

  useEffect(() => {
    if (held || leaving || timeout <= 0) return;
    const timer = setTimeout(() => onDismiss(id), timeout);
    return () => clearTimeout(timer);
  }, [held, leaving, timeout, id, onDismiss]);

  useEffect(() => {
    if (!leaving) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => onGone(id), still ? 0 : LEAVING);
    return () => clearTimeout(timer);
  }, [leaving, id, onGone]);

  return (
    <div
      className={cx('nv-toast', `nv-toast--${tone}`, leaving && 'is-leaving')}
      // An error interrupts; everything else waits its turn in the polite region.
      role={tone === 'danger' ? 'alert' : undefined}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span className="nv-alert__icon" aria-hidden="true">{MARKS[tone]}</span>
      <div className="nv-alert__body">
        {title && <p className="nv-alert__title">{title}</p>}
        <p className="nv-alert__text">{message}</p>
      </div>
      <button className="nv-alert__close" type="button" aria-label={dismissLabel} onClick={() => onDismiss(id)}>
        ×
      </button>
    </div>
  );
}
