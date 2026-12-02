"use client";

import { X } from "lucide-react";
import { useSyncExternalStore } from "react";

type Toast = { id: number; message: string; tone: "success" | "error" };

const DURATION_MS = 3500;
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Hiện thông báo ngắn ở góc màn hình; tự ẩn sau vài giây. Gọi được ở mọi Client Component. */
export function toast(message: string, tone: Toast["tone"] = "success") {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, message, tone }]; // tối đa 3 cái
  emit();
  setTimeout(() => dismiss(id), DURATION_MS);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: Toast[] = [];

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:right-6 md:bottom-6 md:left-auto md:items-end"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="glass-strong pointer-events-auto flex items-center gap-3 rounded-xl py-2 pr-2 pl-4 text-sm shadow-lg"
        >
          <span className={t.tone === "error" ? "text-expense" : "text-fg"}>
            {t.message}
          </span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="rounded-lg p-1 text-fg-muted hover:bg-fg/10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            aria-label="Đóng thông báo"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
