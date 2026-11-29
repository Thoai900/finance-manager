import { cache } from "react";
import type { TransactionFormContext } from "@/components/transactions/transaction-dialog";
import { db } from "@/lib/db";
import type { NoteHint } from "@/lib/note-hint";
import { normalizeVn } from "@/lib/vn-text";
import { requireOwner } from "@/server/auth-guard";
import { listAccounts } from "./accounts";
import { listCategoryTree } from "./categories";
import { getLastUsedAccountId } from "./transactions";

const DAY = 24 * 60 * 60 * 1000;
/** Số nút danh mục hiện sẵn trong form. */
export const TOP_CATEGORY_COUNT = 8;
const MAX_NOTE_HINTS = 300;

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
  const kindOf = new Map<string, Kind>();
  for (const c of tree) {
    kindOf.set(c.id, c.kind);
    for (const ch of c.children) kindOf.set(ch.id, c.kind);
  }
  const result: Record<Kind, string[]> = { income: [], expense: [] };
  const add = (id: string) => {
    const kind = kindOf.get(id);
    const list = kind ? result[kind] : null;
    if (list && list.length < TOP_CATEGORY_COUNT && !list.includes(id))
      list.push(id);
  };
  for (const u of usage) if (u.categoryId) add(u.categoryId);
  for (const c of tree) add(c.id);
  return result;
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
    };
  },
);
