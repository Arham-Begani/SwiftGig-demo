import { createContext, useCallback, useContext, useState } from "react";
import { X } from "lucide-react";
import { t } from "../i18n";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (message, type = "success") => {
      const id = Math.random().toString(36).slice(2);
      setToasts((t) => [...t.slice(-2), { id, message, type }]);
      setTimeout(() => dismiss(id), type === "error" ? 5000 : 3200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-8" aria-live="polite">
        {toasts.map((item) => (
          <div
            key={item.id}
            role={item.type === "error" ? "alert" : "status"}
            className="pointer-events-auto flex w-full max-w-md animate-sheet items-start gap-3 rounded-2xl bg-[#1a1a17] shadow-pop px-4 py-3 text-[15px] text-[#f7f6f2] shadow-pop dark:bg-[#edebe4] dark:text-[#1a1a17]"
          >
            {item.type === "error" && <span className="mt-[7px] size-2 shrink-0 rounded-full bg-[#f2786a] dark:bg-[#b42318]" />}
            <p className="flex-1 leading-snug">{item.message}</p>
            <button onClick={() => dismiss(item.id)} className="opacity-60 hover:opacity-100" aria-label={t("Dismiss")}>
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);
