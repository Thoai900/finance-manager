"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

type Toast = {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
};
type ShowToast = (toast: Omit<Toast, "id">) => void;

const ToastContext = createContext<ShowToast>(() => {});
const DURATION_MS = 6000;

/** Hiện một thông báo ngắn ở cuối màn hình. Thông báo mới thay thông báo cũ. */
export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback<ShowToast>(
    (t) => setToast({ ...t, id: Date.now() }),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {/* Vùng aria-live luôn có sẵn để trình đọc màn hình đọc được thông báo mới. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex justify-center md:bottom-6 md:left-72"
      >
        {toast ? (
          <div
            key={toast.id}
            className="glass-strong pointer-events-auto flex max-w-md items-center gap-3 rounded-xl py-2 pr-2 pl-4 text-sm text-fg shadow-lg"
          >
            <span>{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  toast.action!.onClick();
                  setToast(null);
                }}
                className="rounded-lg px-2 py-1 font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                {toast.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-fg-muted hover:text-fg focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}
