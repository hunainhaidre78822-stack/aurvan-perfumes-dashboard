import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counterRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'info', options = {}) => {
      if (!message) return null;
      counterRef.current += 1;
      const id = `toast-${Date.now()}-${counterRef.current}`;
      const duration = options.duration ?? (type === 'error' ? 6500 : 4200);
      setToasts((current) => [...current.slice(-3), { id, message: String(message), type }]);
      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      push,
      success: (message, options) => push(message, 'success', options),
      error: (message, options) => push(message, 'error', options),
      info: (message, options) => push(message, 'info', options),
      dismiss,
    }),
    [push, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.type] || Info;
          return (
            <div key={toast.id} className={`toast-item toast-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
              <Icon size={16} className="mt-0.5 shrink-0" style={{ color: toast.type === 'error' ? '#f08a80' : toast.type === 'success' ? '#8fd3a4' : '#d9bc7d' }} />
              <p>{toast.message}</p>
              <button type="button" className="shrink-0 rounded p-0.5 text-white/50 transition-colors hover:text-white" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
