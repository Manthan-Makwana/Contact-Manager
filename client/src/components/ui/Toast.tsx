import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/format';

export type ToastTone = 'success' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  action?: ToastAction;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success', action?: ToastAction) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message, action }]);
      window.setTimeout(() => {
        dismiss(id);
      }, action ? 6500 : 3600);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-32px)] max-w-[390px] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 rounded-[8px] border bg-white px-3.5 py-2.5 text-[13px] text-[#18181B] shadow-[0_6px_20px_rgba(24,24,27,0.08)] transition-all duration-150',
              toast.tone === 'error' ? 'border-[#FECACA]' : 'border-[#E4E4E7]'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.tone === 'success' ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[#15803D]"
                  strokeWidth={1.75}
                />
              ) : (
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[#DC2626]"
                  strokeWidth={1.75}
                />
              )}
              <span className="truncate font-medium">{toast.message}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss(toast.id);
                  }}
                  className="rounded-[4px] px-2 py-1 text-[12px] font-medium text-[#2563EB] transition-colors duration-150 hover:bg-[#EFF6FF]"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-[4px] p-1 text-[#A1A1AA] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
