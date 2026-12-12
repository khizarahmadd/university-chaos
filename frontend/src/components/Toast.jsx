import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const remove = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const add = useCallback((tone, message) => {
    const id = nextId++;
    setToasts((list) => [...list.slice(-2), { id, tone, message }]);
    setTimeout(() => remove(id), tone === 'error' ? 8000 : 5000);
  }, [remove]);
  const value = useMemo(() => ({ success: (m) => add('success', m), error: (m) => add('error', m) }), [add]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast" data-tone={t.tone}>
            <p>{t.message}</p>
            <button type="button" className="icon-button" onClick={() => remove(t.id)} aria-label="Close message">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
