import type { CsvValue } from "@/lib/csv";
import { toVnIsoDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { requireOwner } from "@/server/auth-guard";
import { buildTxWhere, type TxFilters } from "./transactions";

export const EXPORT_HEADER = [
  "Ngày",
  "Loại",
  "Số tiền",
  "Ví",
  "Ví nhận",
  "Danh mục",
  "Danh mục con",
  "Ghi chú",
  "Đối tác",
  "Nội dung sao kê",
  "Nguồn",
];

const TYPE_LABELS = { income: "Thu", expense: "Chi", transfer: "Chuyển khoản" };

/**
 * Mọi giao dịch khớp bộ lọc (không phân trang), cũ nhất trước.
 * Số tiền có dấu: chi là số âm, thu là số dương, chuyển khoản là số dương.
 */
export async function exportTransactionRows(
  f: TxFilters,
): Promise<CsvValue[][]> {
  await requireOwner();
  const items = await db.transaction.findMany({
    where: buildTxWhere(f),
    include: {
      account: { select: { name: true } },
      toAccount: { select: { name: true } },
      category: { select: { name: true, parent: { select: { name: true } } } },
    },
    orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }],
  });
  return items.map((tx) => {
    const parent = tx.category?.parent?.name;
    return [
      toVnIsoDate(tx.occurredAt),
      TYPE_LABELS[tx.type],
      tx.type === "expense" ? -tx.amount : tx.amount,
      tx.account.name,
      tx.toAccount?.name,
      parent ?? tx.category?.name,
      parent ? tx.category?.name : null,
      tx.note,
      tx.counterparty,
      tx.rawDescription,
      tx.importBatchId ? "Sao kê" : "Nhập tay",
    ];
  });
}
