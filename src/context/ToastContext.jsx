import { createContext, useCallback, useContext, useState } from "react";
import { BellRing, CircleAlert, CircleCheck, X } from "lucide-react";

const ICONS = { success: CircleCheck, info: BellRing, warning: CircleAlert };

function ToastIcon({ kind }) {
  const Icon = ICONS[kind];
  return Icon ? <Icon size={18} /> : null;
}

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const showToast = useCallback((message, kind = "success") => {
    const id = crypto.randomUUID();
    setToasts((list) => [...list, { id, message, kind }]);
    setTimeout(() => dismiss(id), kind === "success" ? 3500 : 6000);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <ToastIcon kind={t.kind} />
            <span>{t.message}</span>
            <button className="icon-btn small" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);
