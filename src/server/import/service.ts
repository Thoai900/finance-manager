// Điều phối nhập sao kê: đọc file → chuẩn hoá → tìm trùng → gợi ý danh mục → tính số dư dự kiến.
import { toVnIsoDate, vnDateToUtc } from "@/lib/dates";
import { db } from "@/lib/db";
import { loadBalances } from "../queries/balances";
import { sortRules, suggestCategory } from "./categorize";
import { MATCH_MAX_DAYS, matchManual } from "./match";
import { type ImportRow, toImportRows } from "./normalize";
import {
  type ParsedStatement,
  parseTechcombank,
  StatementError,
} from "./techcombank";
import { readXlsxRows } from "./xlsx";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type AnalyzedRow = ImportRow & {
  duplicate: boolean;
  suggestedCategoryId: string | null;
  /** Giao dịch nhập tay khớp với dòng này (sẽ được ghép thay vì nhập thêm). */
  matchId: string | null;
};

/** Giao dịch nhập tay của ví quanh kỳ sao kê, để ghép và để liệt kê khoản chưa khớp. */
export type ManualCandidate = {
  id: string;
  type: "income" | "expense" | "transfer";
  amount: bigint;
  accountId: string;
  toAccountId: string | null;
  /** Tiền vào (+) hay ra (−) ví đang nhập, theo đồng. */
  signed: bigint;
  date: string;
  occurredAt: Date;
  note: string | null;
  label: string;
  inPeriod: boolean;
};

export type Analysis = {
  statement: ParsedStatement;
  account: { id: string; name: string };
  rows: AnalyzedRow[];
  manual: ManualCandidate[];
  categoryKinds: Map<string, "income" | "expense">;
  /** Ví chưa có giao dịch nào → lần nhập này đặt số dư ban đầu = số dư đầu kỳ. */
  setsInitialBalance: boolean;
  balanceBefore: bigint;
  balanceAfter: bigint;
};

export async function analyzeStatement(
  file: File,
  accountId: string,
): Promise<Analysis> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw new StatementError("Hãy chọn file Excel (.xlsx) tải từ Techcombank");
  }
  if (file.size > MAX_FILE_BYTES)
    throw new StatementError("File quá lớn (tối đa 5 MB)");

  const account = await db.account.findUnique({ where: { id: accountId } });
  if (!account) throw new StatementError("Không tìm thấy ví");
  if (account.archived) throw new StatementError("Ví đã lưu trữ");

  let sheet;
  try {
    sheet = await readXlsxRows(await file.arrayBuffer());
  } catch {
    throw new StatementError(
      "Không đọc được file Excel. Hãy tải lại file sao kê từ Techcombank.",
    );
  }
  const statement = parseTechcombank(sheet);
  const importRows = toImportRows(statement.rows);

  const DAY = 24 * 60 * 60 * 1000;
  const periodStart = vnDateToUtc(statement.periodFrom)!;
  const periodEnd = new Date(vnDateToUtc(statement.periodTo)!.getTime() + DAY);
  const [existing, manualTx, rules, categories, txCount, balances] =
    await Promise.all([
      db.transaction.findMany({
        where: {
          OR: [{ accountId }, { toAccountId: accountId }],
          importKey: { in: importRows.map((r) => r.importKey) },
        },
        select: { importKey: true },
      }),
      db.transaction.findMany({
        where: {
          importBatchId: null,
          OR: [{ accountId }, { toAccountId: accountId }],
          occurredAt: {
            gte: new Date(periodStart.getTime() - MATCH_MAX_DAYS * DAY),
            lt: new Date(periodEnd.getTime() + MATCH_MAX_DAYS * DAY),
          },
        },
        include: {
          category: { select: { name: true } },
          account: { select: { name: true } },
          toAccount: { select: { name: true } },
        },
        orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }],
      }),
      db.categoryRule.findMany(),
      db.category.findMany({ select: { id: true, kind: true } }),
      db.transaction.count({
        where: { OR: [{ accountId }, { toAccountId: accountId }] },
      }),
      loadBalances(accountId),
    ]);
  const existingKeys = new Set(existing.map((t) => t.importKey));
  const categoryKinds = new Map(categories.map((c) => [c.id, c.kind]));
  const sortedRules = sortRules(rules);

  const manual: ManualCandidate[] = manualTx.map((t) => {
    const incoming =
      t.type === "income" ||
      (t.type === "transfer" && t.toAccountId === accountId);
    return {
      id: t.id,
      type: t.type,
      amount: t.amount,
      accountId: t.accountId,
      toAccountId: t.toAccountId,
      signed: incoming ? t.amount : -t.amount,
      date: toVnIsoDate(t.occurredAt),
      occurredAt: t.occurredAt,
      note: t.note,
      label:
        t.type === "transfer"
          ? `Chuyển khoản ${t.account.name} → ${t.toAccount?.name ?? ""}`
          : (t.category?.name ?? "Chưa phân loại"),
      inPeriod: t.occurredAt >= periodStart && t.occurredAt < periodEnd,
    };
  });
  const isDuplicate = (r: ImportRow) => existingKeys.has(r.importKey);
  const matches = matchManual(
    importRows.filter((r) => !isDuplicate(r)),
    manual,
    accountId,
  );

  const rows: AnalyzedRow[] = importRows.map((r) => ({
    ...r,
    duplicate: isDuplicate(r),
    suggestedCategoryId: suggestCategory(r, sortedRules, categoryKinds),
    matchId: matches.get(r.importKey) ?? null,
  }));

  // Giao dịch nhập tay sắp được ghép trở thành dòng sao kê, nên không tính là "đã có giao dịch".
  const setsInitialBalance = txCount - matches.size === 0;
  const balanceBefore = balances.get(accountId) ?? account.initialBalance;
  const signed = (r: ImportRow) => (r.type === "income" ? r.amount : -r.amount);
  // Ví mới: chỉ còn các dòng sao kê (kể cả dòng ghép). Ví cũ: dòng ghép đã nằm trong số dư.
  const balanceAfter = setsInitialBalance
    ? rows
        .filter((r) => !r.duplicate)
        .reduce((sum, r) => sum + signed(r), statement.opening)
    : rows
        .filter((r) => !r.duplicate && !r.matchId)
        .reduce((sum, r) => sum + signed(r), balanceBefore);

  return {
    statement,
    account: { id: account.id, name: account.name },
    rows,
    manual,
    categoryKinds,
    setsInitialBalance,
    balanceBefore,
    balanceAfter,
  };
}
