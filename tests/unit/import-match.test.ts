import { describe, expect, test } from "vitest";
import {
  type ManualTx,
  matchManual,
  type MatchRow,
} from "@/server/import/match";

const ACC = "tcb";
const row = (
  importKey: string,
  type: "income" | "expense",
  amount: bigint,
  date: string,
): MatchRow => ({ importKey, type, amount, date });
const tx = (
  id: string,
  type: ManualTx["type"],
  amount: bigint,
  date: string,
  accountId = ACC,
  toAccountId: string | null = null,
): ManualTx => ({ id, type, amount, date, accountId, toAccountId });

describe("matchManual", () => {
  test("cùng số tiền, cùng chiều, lệch ≤ 3 ngày thì ghép", () => {
    const m = matchManual(
      [row("FT1", "expense", 50_000n, "2026-11-10")],
      [tx("a", "expense", 50_000n, "2026-11-07")],
      ACC,
    );
    expect(m.get("FT1")).toBe("a");
  });

  test("không ghép khi lệch số tiền, lệch quá 3 ngày, khác ví hoặc ngược chiều", () => {
    const m = matchManual(
      [row("FT1", "expense", 50_000n, "2026-11-10")],
      [
        tx("amount", "expense", 51_000n, "2026-11-10"),
        tx("late", "expense", 50_000n, "2026-11-14"),
        tx("other", "expense", 50_000n, "2026-11-10", "cash"),
        tx("income", "income", 50_000n, "2026-11-10"),
      ],
      ACC,
    );
    expect(m.size).toBe(0);
  });

  test("chuyển khoản: tiền ra khớp ví nguồn, tiền vào khớp ví đích", () => {
    const m = matchManual(
      [
        row("OUT", "expense", 2_000_000n, "2026-11-10"),
        row("IN", "income", 500_000n, "2026-11-12"),
      ],
      [
        tx("atm", "transfer", 2_000_000n, "2026-11-10", ACC, "cash"),
        tx("nap", "transfer", 500_000n, "2026-11-12", "cash", ACC),
      ],
      ACC,
    );
    expect(m.get("OUT")).toBe("atm");
    expect(m.get("IN")).toBe("nap");
  });

  test("mỗi giao dịch chỉ ghép một lần, cặp gần ngày nhất trước", () => {
    const m = matchManual(
      [
        row("FT1", "expense", 35_000n, "2026-11-10"),
        row("FT2", "expense", 35_000n, "2026-11-12"),
      ],
      [
        tx("a", "expense", 35_000n, "2026-11-12"),
        tx("b", "expense", 35_000n, "2026-11-10"),
        tx("c", "expense", 35_000n, "2026-11-11"),
      ],
      ACC,
    );
    expect(m.get("FT1")).toBe("b");
    expect(m.get("FT2")).toBe("a");
    expect([...m.values()]).not.toContain("c");
  });
});
