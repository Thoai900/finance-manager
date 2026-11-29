"use client";

import { createContext, useContext, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { todayVnIso } from "@/lib/dates";
import { formatVnd, formatVndPlain, parseAmountInput } from "@/lib/money";
import { type NoteHint, suggestCategoryFromNote } from "@/lib/note-hint";
import {
  deleteTransaction,
  createTransaction,
  updateTransaction,
} from "@/server/actions/transactions";
import { ConfirmDialog } from "../confirm-dialog";
import { FormError, FormField } from "../form-field";
import { GlassButton } from "../glass/glass-button";
import { GlassDialog } from "../glass/glass-dialog";
import { GlassInput } from "../glass/glass-input";
import { GlassSelect } from "../glass/glass-select";
import { useToast } from "../toast";
import { useActionForm } from "../use-action-form";

export type TxType = "expense" | "income" | "transfer";
type Kind = "income" | "expense";
export type AccountOption = { id: string; name: string; archived: boolean };
export type CategoryOption = {
  id: string;
  name: string;
  kind: Kind;
  children: { id: string; name: string }[];
};
/** Giá trị đã chuẩn hoá cho form: số tiền "50.000", ngày "2026-11-28". */
export type TransactionFormValues = {
  id: string;
  type: TxType;
  amount: string;
  date: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  note: string;
  /** Có nếu giao dịch nhập từ sao kê: khi đó chỉ sửa được danh mục và ghi chú. */
  source: { counterparty: string | null; description: string | null } | null;
};

export type TransactionFormContext = {
  accounts: AccountOption[];
  categories: CategoryOption[];
  defaultAccountId: string;
  /** Danh mục hiện sẵn thành nút, theo loại thu/chi (dùng nhiều nhất trước). */
  topCategoryIds: Record<Kind, string[]>;
  noteHints: NoteHint[];
  /** Mẫu một chạm: giao dịch nhập tay hay lặp lại. */
  templates: TxTemplate[];
};

/** Giao dịch mẫu để lưu bằng một chạm. `amount`: số nguyên dạng chuỗi ("35000"). */
export type TxTemplate = {
  type: TxType;
  amount: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  note: string | null;
};

/**
 * Giá trị ban đầu cho form thêm: giữ lại loại, ngày, ví sau "Lưu & thêm tiếp",
 * hoặc nhận số tiền/ghi chú từ dòng nhập nhanh.
 */
export type Draft = {
  type: TxType;
  date: string;
  accountId: string;
  amount?: string;
  note?: string;
};

/** Tên danh mục (gồm danh mục con) theo id. */
export function categoryName(ctx: TransactionFormContext, id: string | null) {
  if (!id) return null;
  return (
    ctx.categories.flatMap((c) => [c, ...c.children]).find((c) => c.id === id)
      ?.name ?? null
  );
}

/** Thông báo "Đã lưu …" kèm nút Hoàn tác (xoá giao dịch vừa tạo). */
export function useSavedToast() {
  const showToast = useToast();
  return (saved: {
    id: string;
    type: TxType;
    amount: bigint | null;
    label: string | null;
  }) => {
    const sign =
      saved.type === "income" ? "+" : saved.type === "expense" ? "−" : "";
    showToast({
      message: `Đã lưu ${sign}${saved.amount !== null ? formatVnd(saved.amount) : ""}${saved.label ? ` · ${saved.label}` : ""}`,
      action: {
        label: "Hoàn tác",
        onClick: async () => {
          const r = await deleteTransaction(saved.id);
          showToast({
            message: r.ok ? "Đã hoàn tác" : `Không hoàn tác được: ${r.error}`,
          });
        },
      },
    });
  };
}

const FormContext = createContext<TransactionFormContext | null>(null);

/** Cung cấp dữ liệu form một lần cho cả danh sách, thay vì truyền cho từng dòng. */
export function TransactionFormProvider({
  value,
  children,
}: {
  value: TransactionFormContext;
  children: React.ReactNode;
}) {
  return <FormContext value={value}>{children}</FormContext>;
}

const TYPE_LABELS: Record<TxType, string> = {
  expense: "Chi",
  income: "Thu",
  transfer: "Chuyển khoản",
};

function AccountSelect({
  name,
  accounts,
  defaultValue,
}: {
  name: string;
  accounts: AccountOption[];
  defaultValue: string;
}) {
  // Ví đã lưu trữ chỉ hiện khi giao dịch đang sửa đang dùng nó.
  const visible = accounts.filter((a) => !a.archived || a.id === defaultValue);
  return (
    <GlassSelect name={name} defaultValue={defaultValue} required>
      <option value="" disabled>
        Chọn ví
      </option>
      {visible.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
          {a.archived ? " (đã lưu trữ)" : ""}
        </option>
      ))}
    </GlassSelect>
  );
}

/** Phần không sửa được của giao dịch từ sao kê; giá trị vẫn gửi lên server qua ô ẩn. */
function ImportedSummary({
  transaction,
  accounts,
}: {
  transaction: TransactionFormValues;
  accounts: AccountOption[];
}) {
  const [y, m, d] = transaction.date.split("-");
  const account = accounts.find((a) => a.id === transaction.accountId)?.name;
  return (
    <div className="glass-strong flex flex-col gap-1 rounded-xl p-3 text-sm">
      <input type="hidden" name="type" value={transaction.type} />
      <input type="hidden" name="amount" value={transaction.amount} />
      <input type="hidden" name="date" value={transaction.date} />
      <input type="hidden" name="accountId" value={transaction.accountId} />
      <p className="font-medium">
        {TYPE_LABELS[transaction.type]} {transaction.amount} đ · {d}/{m}/{y} ·{" "}
        {account}
      </p>
      {transaction.source?.counterparty ? (
        <p>Đối tác: {transaction.source.counterparty}</p>
      ) : null}
      {transaction.source?.description ? (
        <p className="break-words text-fg-muted">
          {transaction.source.description}
        </p>
      ) : null}
      <p className="text-fg-muted">
        Từ sao kê: chỉ sửa được danh mục và ghi chú.
      </p>
    </div>
  );
}

const UNIT_BUTTONS = [
  { suffix: "k", label: "nghìn" },
  { suffix: "tr", label: "triệu" },
] as const;

/** Ô số tiền nhận "35k", "1tr2"…; hiện số đã hiểu ngay bên dưới. */
function AmountField({
  defaultValue,
  autoFocus,
}: {
  defaultValue?: string;
  autoFocus: boolean;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(defaultValue ?? "");
  const value = text.trim() ? parseAmountInput(text) : null;

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={id} className="text-fg-muted">
        Số tiền (đ)
      </label>
      <div className="flex gap-2">
        <GlassInput
          ref={inputRef}
          id={id}
          name="amount"
          inputMode="numeric"
          autoComplete="off"
          placeholder="VD: 35k, 1tr2"
          value={text}
          onChange={(e) => setText(e.target.value)}
          // Rời ô: số gõ liền ("35000") được hiện lại có dấu chấm ("35.000").
          onBlur={() => {
            if (value !== null && /^[\d.,\s]+$/.test(text))
              setText(formatVndPlain(value));
          }}
          aria-describedby={`${id}-preview`}
          className="text-base"
          required
          autoFocus={autoFocus}
        />
        {UNIT_BUTTONS.map(({ suffix, label }) => (
          <button
            key={suffix}
            type="button"
            aria-label={`Thêm ${suffix} (${label})`}
            // Không lấy focus khỏi ô số tiền, để bàn phím điện thoại không bị đóng.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => {
              setText((t) => t.trim() + suffix);
              inputRef.current?.focus();
            }}
            className="glass h-10 shrink-0 rounded-xl px-3 font-medium hover:brightness-110 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            {suffix}
          </button>
        ))}
      </div>
      <p id={`${id}-preview`} className="min-h-5 text-fg-muted tabular-nums">
        {!text.trim()
          ? "Gõ tắt được: 35k = 35.000 đ, 1tr2 = 1.200.000 đ"
          : value !== null && value > 0n
            ? `= ${formatVnd(value)}`
            : "Chưa hiểu số tiền này"}
      </p>
    </div>
  );
}

/** Nút chọn nhanh các danh mục hay dùng, kèm ô chọn đầy đủ cho danh mục khác. */
function CategoryPicker({
  categories,
  topIds,
  value,
  onChange,
  suggested,
}: {
  categories: CategoryOption[];
  topIds: string[];
  value: string | null;
  onChange: (id: string) => void;
  suggested: boolean;
}) {
  const names = new Map<string, { short: string; full: string }>();
  for (const c of categories) {
    names.set(c.id, { short: c.name, full: c.name });
    for (const ch of c.children)
      names.set(ch.id, { short: ch.name, full: `${c.name} › ${ch.name}` });
  }
  const chips = topIds.filter((id) => names.has(id));
  if (value && names.has(value) && !chips.includes(value)) chips.unshift(value);

  return (
    <fieldset className="flex flex-col gap-1.5 text-sm">
      <legend className="mb-1.5 text-fg-muted">Danh mục</legend>
      <div className="flex flex-wrap gap-2">
        {chips.map((id) => (
          <label
            key={id}
            title={names.get(id)!.full}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1.5 font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
              value === id
                ? "bg-accent text-accent-fg"
                : "glass text-fg hover:brightness-110",
            )}
          >
            <input
              type="radio"
              name="categoryId"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            {names.get(id)!.short}
          </label>
        ))}
      </div>
      <GlassSelect
        aria-label="Danh mục khác"
        value=""
        onChange={(e) => e.target.value && onChange(e.target.value)}
      >
        <option value="">Danh mục khác…</option>
        {categories.flatMap((c) => [
          <option key={c.id} value={c.id}>
            {c.name}
          </option>,
          ...c.children.map((child) => (
            <option key={child.id} value={child.id}>
              {c.name} › {child.name}
            </option>
          )),
        ])}
      </GlassSelect>
      {suggested ? (
        <p className="text-fg-muted">Đã chọn theo ghi chú của lần trước.</p>
      ) : null}
    </fieldset>
  );
}

/**
 * Form thêm/sửa giao dịch. Khi thêm: `onAgain` có thì hiện nút "Lưu & thêm tiếp".
 * Thứ tự ô theo mức hay thay đổi: số tiền → danh mục → ghi chú → ngày/ví (thường để mặc định).
 */
export function TransactionForm({
  ctx,
  transaction,
  draft,
  autoFocusAmount = true,
  onDone,
  onAgain,
}: {
  ctx: TransactionFormContext;
  transaction?: TransactionFormValues;
  draft?: Draft;
  /** false khi ô nhập nhanh một dòng đang được focus. */
  autoFocusAmount?: boolean;
  onDone: () => void;
  onAgain?: (draft: Draft) => void;
}) {
  const showSaved = useSavedToast();
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const [type, setType] = useState<TxType>(
    transaction?.type ?? draft?.type ?? "expense",
  );
  // Danh mục người dùng đã chọn. Chưa chọn thì dùng gợi ý theo ghi chú, tính lại mỗi lần hiển thị
  // để gợi ý theo kịp dữ liệu mới (ghi chú vừa lưu bằng "Lưu & thêm tiếp").
  const [chosenCategoryId, setChosenCategoryId] = useState<string | null>(
    transaction?.categoryId ?? null,
  );
  const [note, setNote] = useState(transaction?.note ?? draft?.note ?? "");
  const [today] = useState(todayVnIso);

  const kind: Kind | null = type === "transfer" ? null : type;
  const categories = kind ? ctx.categories.filter((c) => c.kind === kind) : [];
  const suggestion =
    kind && !chosenCategoryId
      ? suggestCategoryFromNote(note, ctx.noteHints, kind)
      : null;
  const categoryId = chosenCategoryId ?? suggestion;

  const { onSubmit, error, pending } = useActionForm(
    transaction ? updateTransaction : createTransaction,
    (result, submitter) => {
      if (transaction) return onDone();
      const form = new FormData(formRef.current!);
      if ("id" in result)
        showSaved({
          id: String(result.id),
          type,
          amount: parseAmountInput(String(form.get("amount") ?? "")),
          label: categoryName(ctx, categoryId),
        });
      if (onAgain && submitter?.dataset.intent === "again") {
        onAgain({
          type,
          date: String(form.get("date") ?? today),
          accountId: String(form.get("accountId") ?? ""),
        });
      } else {
        onDone();
      }
    },
  );
  const accountDefault =
    transaction?.accountId ?? draft?.accountId ?? ctx.defaultAccountId;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      // Enter trong ô nhập = "Lưu" (không phải nút gửi đầu tiên). Bỏ qua khi bộ gõ tiếng Việt đang ghép chữ.
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          !e.nativeEvent.isComposing &&
          e.target instanceof HTMLInputElement
        ) {
          e.preventDefault();
          if (!pending) formRef.current?.requestSubmit(saveRef.current);
        }
      }}
      className="flex flex-col gap-4"
    >
      {transaction ? (
        <input type="hidden" name="id" value={transaction.id} />
      ) : null}
      {transaction?.source ? (
        <ImportedSummary transaction={transaction} accounts={ctx.accounts} />
      ) : (
        <>
          <fieldset className="glass-strong grid grid-cols-3 gap-1 rounded-xl p-1">
            <legend className="sr-only">Loại giao dịch</legend>
            {(Object.keys(TYPE_LABELS) as TxType[]).map((t) => (
              <label
                key={t}
                className={cn(
                  "cursor-pointer rounded-lg py-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                  type === t
                    ? "bg-accent text-accent-fg"
                    : "text-fg-muted hover:text-fg",
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value={t}
                  checked={type === t}
                  onChange={() => {
                    setType(t);
                    setChosenCategoryId(null);
                  }}
                  className="sr-only"
                />
                {TYPE_LABELS[t]}
              </label>
            ))}
          </fieldset>

          <AmountField
            defaultValue={transaction?.amount ?? draft?.amount}
            autoFocus={autoFocusAmount}
          />
        </>
      )}

      {kind ? (
        <CategoryPicker
          // key: chọn lại danh mục khi đổi giữa Thu và Chi
          key={kind}
          categories={categories}
          topIds={ctx.topCategoryIds[kind]}
          value={categoryId}
          suggested={suggestion !== null}
          onChange={setChosenCategoryId}
        />
      ) : null}

      <FormField label="Ghi chú">
        <GlassInput
          name="note"
          maxLength={200}
          autoComplete="off"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </FormField>

      {transaction?.source ? null : (
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Ngày">
            <GlassInput
              type="date"
              name="date"
              defaultValue={transaction?.date ?? draft?.date ?? today}
              required
            />
          </FormField>
          <FormField label={type === "transfer" ? "Từ ví" : "Ví"}>
            <AccountSelect
              name="accountId"
              accounts={ctx.accounts}
              defaultValue={accountDefault}
            />
          </FormField>
        </div>
      )}

      {type === "transfer" ? (
        <FormField label="Đến ví">
          <AccountSelect
            name="toAccountId"
            accounts={ctx.accounts}
            defaultValue={transaction?.toAccountId ?? ""}
          />
        </FormField>
      ) : null}

      <FormError message={error} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        {transaction ? (
          <div className="mr-auto">
            <ConfirmDialog
              trigger={<GlassButton type="button">Xoá</GlassButton>}
              title="Xoá giao dịch?"
              description="Số dư ví sẽ được tính lại. Thao tác này không thể hoàn tác."
              confirmLabel="Xoá giao dịch"
              onConfirm={async () => {
                const r = await deleteTransaction(transaction.id);
                if (r.ok) onDone();
                return r;
              }}
            />
          </div>
        ) : null}
        <GlassButton type="button" onClick={onDone}>
          Huỷ
        </GlassButton>
        {onAgain && !transaction ? (
          <GlassButton type="submit" data-intent="again" disabled={pending}>
            Lưu & thêm tiếp
          </GlassButton>
        ) : null}
        <GlassButton
          ref={saveRef}
          type="submit"
          variant="primary"
          disabled={pending}
        >
          {pending ? "Đang lưu…" : "Lưu"}
        </GlassButton>
      </div>
    </form>
  );
}

/** Hộp thoại sửa giao dịch; dữ liệu form lấy từ `TransactionFormProvider`. */
export function TransactionFormDialog({
  trigger,
  transaction,
}: {
  trigger: React.ReactNode;
  transaction: TransactionFormValues;
}) {
  const ctx = useContext(FormContext);
  const [open, setOpen] = useState(false);
  if (!ctx) throw new Error("Thiếu TransactionFormProvider");
  return (
    <GlassDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title="Sửa giao dịch"
    >
      <TransactionForm
        ctx={ctx}
        transaction={transaction}
        onDone={() => setOpen(false)}
      />
    </GlassDialog>
  );
}
