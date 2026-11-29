"use client";

import { Plus, Zap } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import { cn } from "@/lib/cn";
import { isoToDmy, todayVnIso } from "@/lib/dates";
import { formatVnd, formatVndPlain, formatVndShort } from "@/lib/money";
import { parseQuickLine, resolveQuickLine } from "@/lib/quick-line";
import { createTransaction } from "@/server/actions/transactions";
import { FormError } from "../form-field";
import { GlassDialog } from "../glass/glass-dialog";
import { GlassInput } from "../glass/glass-input";
import {
  categoryName,
  type Draft,
  TransactionForm,
  type TransactionFormContext,
  type TxTemplate,
  useSavedToast,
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
    <QuickAddContext value={{ open, setOpen }}>
      {children}
      {/* Suspense: useSearchParams phải chờ ở route động (cacheComponents). */}
      <Suspense fallback={null}>
        <OpenFromUrl setOpen={setOpen} />
      </Suspense>
    </QuickAddContext>
  );
}

/** `?add=1` (lối tắt của app cài trên màn hình chính) → mở hộp thoại rồi bỏ tham số khỏi URL. */
function OpenFromUrl({ setOpen }: { setOpen: (open: boolean) => void }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const add = searchParams.get("add") === "1";

  useEffect(() => {
    if (!add) return;
    setOpen(true);
    const rest = new URLSearchParams(searchParams);
    rest.delete("add");
    const qs = rest.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [add, setOpen, pathname, router, searchParams]);

  return null;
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

function txFormData(values: Record<string, string | null>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) if (v !== null) fd.set(k, v);
  return fd;
}

/**
 * Nhập cả giao dịch trong một dòng: "cafe 35k hôm qua", "+ lương 25tr".
 * Đủ số tiền và đoán được danh mục → Enter lưu ngay vào ví mặc định, ô trống lại để nhập tiếp.
 * Thiếu → Enter chuyển phần đã hiểu xuống form bên dưới để điền nốt.
 */
function QuickLineInput({
  ctx,
  autoFocus,
  onHandoff,
}: {
  ctx: TransactionFormContext;
  autoFocus: boolean;
  onHandoff: (draft: Draft) => void;
}) {
  const id = useId();
  const showSaved = useSavedToast();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [today] = useState(todayVnIso);

  const line = parseQuickLine(text, today);
  const { type, categoryId } = resolveQuickLine(line, ctx.noteHints);
  const account = ctx.accounts.find((a) => a.id === ctx.defaultAccountId);
  const complete = line.amount !== null && categoryId !== null;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || pending) return;
    if (!complete) {
      onHandoff({
        type,
        date: line.date,
        accountId: ctx.defaultAccountId,
        amount: line.amount !== null ? formatVndPlain(line.amount) : undefined,
        note: line.note,
      });
      setText("");
      return;
    }
    startTransition(async () => {
      const r = await createTransaction(
        txFormData({
          type,
          amount: line.amount!.toString(),
          date: line.date,
          accountId: ctx.defaultAccountId,
          categoryId,
          note: line.note,
        }),
      );
      if (!r.ok) return setError(r.error);
      setError(null);
      setText("");
      showSaved({
        id: r.id,
        type,
        amount: line.amount,
        label: categoryName(ctx, categoryId),
      });
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={id} className="flex items-center gap-1.5 text-fg-muted">
        <Zap className="size-4" aria-hidden />
        Nhập nhanh một dòng
      </label>
      <GlassInput
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="cafe 35k · grab 50k hôm qua · + lương 25tr"
        autoComplete="off"
        enterKeyHint="done"
        aria-describedby={`${id}-preview`}
        readOnly={pending}
        className="text-base"
        autoFocus={autoFocus}
      />
      <p id={`${id}-preview`} className="min-h-5 text-fg-muted">
        {!text.trim()
          ? "Enter để lưu vào ví mặc định. Dấu + đầu dòng là khoản thu."
          : [
              type === "income" ? "Thu" : "Chi",
              line.amount !== null ? formatVnd(line.amount) : "chưa có số tiền",
              categoryName(ctx, categoryId) ?? "chưa đoán được danh mục",
              isoToDmy(line.date),
              account?.name,
            ]
              .filter(Boolean)
              .join(" · ") +
            (complete ? " — Enter để lưu" : " — Enter để điền tiếp ở form")}
      </p>
      <FormError message={error} />
    </form>
  );
}

function templateLabel(ctx: TransactionFormContext, t: TxTemplate) {
  return (
    t.note ??
    categoryName(ctx, t.categoryId) ??
    (t.type === "transfer" ? "Chuyển khoản" : "Giao dịch")
  );
}

/** Lưu ngay bằng một chạm các giao dịch hay lặp lại, ngày hôm nay. Có nút Hoàn tác trên thông báo. */
function TemplateButtons({
  ctx,
  onSaved,
}: {
  ctx: TransactionFormContext;
  onSaved: () => void;
}) {
  const showSaved = useSavedToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(t: TxTemplate) {
    startTransition(async () => {
      const r = await createTransaction(
        txFormData({
          type: t.type,
          amount: t.amount,
          date: todayVnIso(),
          accountId: t.accountId,
          toAccountId: t.toAccountId,
          categoryId: t.categoryId,
          note: t.note,
        }),
      );
      if (!r.ok) return setError(r.error);
      showSaved({
        id: r.id,
        type: t.type,
        amount: BigInt(t.amount),
        label: templateLabel(ctx, t),
      });
      onSaved();
    });
  }

  return (
    <section aria-label="Lưu ngay" className="flex flex-col gap-1.5 text-sm">
      <p className="text-fg-muted">Lưu ngay (hôm nay)</p>
      <div className="flex flex-wrap gap-2">
        {ctx.templates.map((t, i) => {
          const label = templateLabel(ctx, t);
          const amount = BigInt(t.amount);
          const account = ctx.accounts.find((a) => a.id === t.accountId)?.name;
          return (
            <button
              key={i}
              type="button"
              disabled={pending}
              onClick={() => save(t)}
              aria-label={`Lưu ngay: ${label}, ${formatVnd(amount)}, ví ${account ?? ""}`}
              className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-50"
            >
              <span>{label}</span>
              <span
                className={cn(
                  "tabular-nums",
                  t.type === "income" && "text-income",
                  t.type === "expense" && "text-expense",
                )}
              >
                {formatVndShort(amount)}
              </span>
            </button>
          );
        })}
      </div>
      <FormError message={error} />
    </section>
  );
}

/** Nội dung hộp thoại; tạo lại mỗi lần mở nên trạng thái luôn bắt đầu mới. */
function QuickAddContent({
  ctx,
  onClose,
}: {
  ctx: TransactionFormContext;
  onClose: () => void;
}) {
  // Máy có chuột/bàn phím: focus ô một dòng. Điện thoại: focus ô số tiền (bàn phím số).
  const [focusLine, setFocusLine] = useState(
    () => window.matchMedia("(pointer: fine)").matches,
  );
  const [round, setRound] = useState(0);
  const [draft, setDraft] = useState<Draft | undefined>();

  function restartForm(next: Draft) {
    setDraft(next);
    setFocusLine(false);
    setRound((r) => r + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      <QuickLineInput ctx={ctx} autoFocus={focusLine} onHandoff={restartForm} />
      {ctx.templates.length ? (
        <TemplateButtons ctx={ctx} onSaved={onClose} />
      ) : null}
      <div
        role="separator"
        className="flex items-center gap-3 text-xs text-fg-muted before:h-px before:flex-1 before:bg-glass-border after:h-px after:flex-1 after:bg-glass-border"
      >
        hoặc điền form
      </div>
      <TransactionForm
        key={round}
        ctx={ctx}
        draft={draft}
        autoFocusAmount={!focusLine}
        onDone={onClose}
        onAgain={restartForm}
      />
    </div>
  );
}

/** Hộp thoại thêm giao dịch dùng chung cho mọi trang. */
export function QuickAddDialog({ ctx }: { ctx: TransactionFormContext }) {
  const { open, setOpen } = useContext(QuickAddContext);
  return (
    <GlassDialog open={open} onOpenChange={setOpen} title="Thêm giao dịch">
      <QuickAddContent ctx={ctx} onClose={() => setOpen(false)} />
    </GlassDialog>
  );
}
