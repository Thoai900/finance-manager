// Ghép dòng sao kê với giao dịch nhập tay đã có, để không tính một khoản hai lần.

/** Số ngày lệch tối đa giữa ngày nhập tay và ngày trên sao kê (ngân hàng ghi ngày làm việc kế tiếp). */
export const MATCH_MAX_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MatchRow = {
  importKey: string;
  type: "income" | "expense";
  amount: bigint;
  /** "2026-11-08" */
  date: string;
};

export type ManualTx = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: bigint;
  /** Ngày giờ VN, "2026-11-08" */
  date: string;
  accountId: string;
  toAccountId: string | null;
};

/** Giao dịch nhập tay có cùng chiều tiền với dòng sao kê của ví `accountId` không. */
function sameDirection(row: MatchRow, tx: ManualTx, accountId: string) {
  if (row.type === "expense")
    return (
      (tx.type === "expense" || tx.type === "transfer") &&
      tx.accountId === accountId
    );
  return (
    (tx.type === "income" && tx.accountId === accountId) ||
    (tx.type === "transfer" && tx.toAccountId === accountId)
  );
}

/**
 * Ghép mỗi dòng sao kê với tối đa một giao dịch nhập tay (và ngược lại):
 * cùng ví, cùng chiều tiền, cùng số tiền, lệch không quá MATCH_MAX_DAYS ngày.
 * Cặp lệch ít ngày nhất được ghép trước. Trả về importKey → id giao dịch nhập tay.
 */
export function matchManual(
  rows: MatchRow[],
  manual: ManualTx[],
  accountId: string,
): Map<string, string> {
  const pairs: { key: string; id: string; days: number; order: number }[] = [];
  rows.forEach((row, order) => {
    for (const tx of manual) {
      if (tx.amount !== row.amount || !sameDirection(row, tx, accountId))
        continue;
      const days =
        Math.abs(Date.parse(row.date) - Date.parse(tx.date)) / DAY_MS;
      if (days <= MATCH_MAX_DAYS)
        pairs.push({ key: row.importKey, id: tx.id, days, order });
    }
  });
  pairs.sort((a, b) => a.days - b.days || a.order - b.order);
  const result = new Map<string, string>();
  const used = new Set<string>();
  for (const p of pairs) {
    if (result.has(p.key) || used.has(p.id)) continue;
    result.set(p.key, p.id);
    used.add(p.id);
  }
  return result;
}
