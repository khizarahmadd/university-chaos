import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useToast } from './components/Toast';

// Loads data for a page. Old data stays visible while new data is loading, so
// the screen never goes blank. `poll` reloads every n milliseconds.
export function useApi(path, { poll } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path, path });
  const latest = useRef(0);

  const reload = useCallback(async (quiet = false) => {
    if (!path) return;
    const id = ++latest.current; // ignores answers that arrive after a newer request
    if (!quiet) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data } = await api(path);
      if (id === latest.current) setState({ data, error: null, loading: false, path });
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, error: quiet ? s.error : error, loading: false }));
    }
  }, [path]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  useEffect(() => {
    if (!poll) return undefined;
    const timer = setInterval(() => { if (!document.hidden) reload(true); }, poll);
    return () => clearInterval(timer);
  }, [poll, reload]);

  return { ...state, reload };
}

// Runs a change (pay, register, save…). Shows the result as a message and
// ignores a second click while the first one is still running. With
// `inline: true` the error is returned instead, for forms inside a dialog.
export function useAction(fn, { inline = false } = {}) {
  const toast = useToast();
  const running = useRef(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const run = useCallback(async (...args) => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(args[0] ?? true);
    setError(null);
    try {
      const result = await fn(...args);
      if (result?.message) toast.success(result.message);
      return result ?? true;
    } catch (err) {
      setError(err.message);
      if (!inline) toast.error(err.message);
      return undefined;
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, [fn, inline, toast]);

  return [run, busy, error];
}

export function useTitle(title) {
  useEffect(() => { document.title = `${title} | University of Infinite Loops`; }, [title]);
}
