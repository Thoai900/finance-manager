"use client";

import { Plus } from "lucide-react";
import { createContext, useContext, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { GlassDialog } from "../glass/glass-dialog";
import {
  type StickyValues,
  TransactionForm,
  type TransactionFormContext,
} from "./transaction-dialog";

type QuickAddState = { open: boolean; setOpen: (open: boolean) => void };
const QuickAddContext = createContext<QuickAddState>({
  open: false,
  setOpen: () => {},
});

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** Trạng thái mở hộp thoại thêm nhanh, dùng chung cho mọi trang. Phím N mở hộp thoại. */
export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() !== "n" ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        isTyping(e.target) ||
        document.querySelector('[role="dialog"]')
      )
        return;
      e.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <QuickAddContext value={{ open, setOpen }}>{children}</QuickAddContext>
  );
}

/** Nút mở hộp thoại thêm giao dịch. `variant="fab"`: nút tròn ở giữa thanh điều hướng dưới. */
export function QuickAddButton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "fab";
}) {
  const { setOpen } = useContext(QuickAddContext);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={variant === "fab" ? "Thêm giao dịch" : undefined}
      aria-keyshortcuts="N"
      className={cn(
        "inline-flex items-center justify-center bg-accent font-medium text-accent-fg shadow-lg shadow-accent/30 transition hover:brightness-110",
        "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent focus-visible:outline-none",
        variant === "fab"
          ? "mx-1 size-12 shrink-0 self-center rounded-full"
          : "h-10 w-full gap-2 rounded-xl px-3 text-sm",
      )}
    >
      <Plus className={variant === "fab" ? "size-6" : "size-4"} aria-hidden />
      {variant === "sidebar" ? (
        <>
          <span className="flex-1 text-left">Thêm giao dịch</span>
          <kbd className="rounded border border-accent-fg/40 px-1.5 text-xs">
            N
          </kbd>
        </>
      ) : null}
    </button>
  );
}

/** Hộp thoại thêm giao dịch. "Lưu & thêm tiếp" giữ loại, ngày, ví và làm mới các ô còn lại. */
export function QuickAddDialog({ ctx }: { ctx: TransactionFormContext }) {
  const { open, setOpen } = useContext(QuickAddContext);
  const [round, setRound] = useState(0);
  const [sticky, setSticky] = useState<StickyValues | undefined>();

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setSticky(undefined);
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange} title="Thêm giao dịch">
      <TransactionForm
        key={round}
        ctx={ctx}
        sticky={sticky}
        onDone={() => onOpenChange(false)}
        onAgain={(values) => {
          setSticky(values);
          setRound((r) => r + 1);
        }}
      />
    </GlassDialog>
  );
}
