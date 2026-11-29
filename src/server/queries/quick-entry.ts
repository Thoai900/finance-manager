import { cache } from "react";
import type {
  TransactionFormContext,
  TxTemplate,
} from "@/components/transactions/transaction-dialog";
import { db } from "@/lib/db";
import type { NoteHint } from "@/lib/note-hint";
import { pickTopCategoryIds } from "@/lib/top-categories";
import { normalizeVn } from "@/lib/vn-text";
import { requireOwner } from "@/server/auth-guard";
import { listAccounts } from "./accounts";
import { listCategoryTree } from "./categories";
import { getLastUsedAccountId } from "./transactions";

const DAY = 24 * 60 * 60 * 1000;
/** Số nút danh mục hiện sẵn trong form. */
export const TOP_CATEGORY_COUNT = 8;
const MAX_NOTE_HINTS = 300;
/** Số mẫu một chạm tối đa, và số lần lặp lại tối thiểu để thành mẫu. */
const MAX_TEMPLATES = 4;
const TEMPLATE_MIN_COUNT = 2;

type Kind = "income" | "expense";

/** Danh mục dùng nhiều nhất 90 ngày qua; thiếu thì bù bằng danh mục gốc theo thứ tự tên. */
async function topCategoryIds(
  tree: Awaited<ReturnType<typeof listCategoryTree>>,
): Promise<Record<Kind, string[]>> {
  const usage = await db.transaction.groupBy({
    by: ["categoryId"],
    where: {
      categoryId: { not: null },
      type: { in: ["income", "expense"] },
      occurredAt: { gte: new Date(Date.now() - 90 * DAY) },
    },
    _count: { _all: true },
    orderBy: { _count: { categoryId: "desc" } },
  });
  return pickTopCategoryIds(
    usage.flatMap((u) => (u.categoryId ? [u.categoryId] : [])),
    tree,
    TOP_CATEGORY_COUNT,
  );
}

/** Ghi chú đã nhập trong 1 năm qua → danh mục hay đi kèm nhất, để gợi ý khi gõ ghi chú. */
async function noteHints(): Promise<NoteHint[]> {
  const rows = await db.transaction.groupBy({
    by: ["note", "categoryId", "type"],
    where: {
      note: { not: null },
      categoryId: { not: null },
      type: { in: ["income", "expense"] },
      occurredAt: { gte: new Date(Date.now() - 365 * DAY) },
    },
    _count: { _all: true },
  });
  // Gộp các ghi chú giống nhau sau khi bỏ dấu ("Cà phê" và "ca phe").
  const counts = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const note = normalizeVn(r.note ?? "");
    if (!note || !r.categoryId) continue;
    const key = `${r.type}|${note}`;
    const byCategory = counts.get(key) ?? new Map<string, number>();
    byCategory.set(
      r.categoryId,
      (byCategory.get(r.categoryId) ?? 0) + r._count._all,
    );
    counts.set(key, byCategory);
  }
  const hints: NoteHint[] = [];
  for (const [key, byCategory] of counts) {
    const [kind, note] = key.split(/\|(.*)/s) as [Kind, string];
    let categoryId = "";
    let best = 0;
    let total = 0;
    for (const [id, n] of byCategory) {
      total += n;
      if (n > best) [categoryId, best] = [id, n];
    }
    hints.push({ note, categoryId, kind, count: total });
  }
  return hints.sort((a, b) => b.count - a.count).slice(0, MAX_NOTE_HINTS);
}

/**
 * Mẫu một chạm: giao dịch nhập tay lặp lại (cùng loại, số tiền, ví, danh mục, ghi chú) trong 90 ngày qua,
 * kể cả giao dịch nhập tay đã ghép với sao kê. Bỏ mẫu có ví đã lưu trữ.
 */
async function templates(activeAccountIds: Set<string>): Promise<TxTemplate[]> {
  const rows = await db.transaction.groupBy({
    by: ["type", "amount", "accountId", "toAccountId", "categoryId", "note"],
    where: {
      OR: [{ importBatchId: null }, { manualOccurredAt: { not: null } }],
      occurredAt: { gte: new Date(Date.now() - 90 * DAY) },
    },
    _count: { _all: true },
    orderBy: { _count: { id: "desc" } },
    take: 30,
  });
  return rows
    .filter(
      (r) =>
        r._count._all >= TEMPLATE_MIN_COUNT &&
        activeAccountIds.has(r.accountId) &&
        (r.toAccountId === null || activeAccountIds.has(r.toAccountId)),
    )
    .slice(0, MAX_TEMPLATES)
    .map((r) => ({
      type: r.type,
      amount: r.amount.toString(),
      accountId: r.accountId,
      toAccountId: r.toAccountId,
      categoryId: r.categoryId,
      note: r.note,
    }));
}

/** Dữ liệu cho form thêm/sửa giao dịch. `cache`: layout và trang dùng chung trong một request. */
export const getTransactionFormContext = cache(
  async (): Promise<TransactionFormContext> => {
    await requireOwner();
    const [accounts, tree, lastAccountId, hints] = await Promise.all([
      listAccounts(),
      listCategoryTree(),
      getLastUsedAccountId(),
      noteHints(),
    ]);
    return {
      accounts: accounts.map((a) => ({
        id: a.id,
        name: a.name,
        archived: a.archived,
      })),
      categories: tree.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind,
        children: c.children.map((ch) => ({ id: ch.id, name: ch.name })),
      })),
      defaultAccountId:
        lastAccountId ?? accounts.find((a) => !a.archived)?.id ?? "",
      topCategoryIds: await topCategoryIds(tree),
      noteHints: hints,
      templates: await templates(
        new Set(accounts.filter((a) => !a.archived).map((a) => a.id)),
      ),
    };
  },
);
