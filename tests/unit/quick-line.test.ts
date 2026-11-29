import { describe, expect, test } from "vitest";
import { formatVndShort } from "@/lib/money";
import type { NoteHint } from "@/lib/note-hint";
import { parseQuickLine, resolveQuickLine } from "@/lib/quick-line";

const TODAY = "2026-11-29";

describe("parseQuickLine", () => {
  test.each([
    ["cafe 35k", { amount: 35000n, date: TODAY, note: "cafe", income: false }],
    ["35k cafe", { amount: 35000n, date: TODAY, note: "cafe", income: false }],
    [
      "grab 50k hôm qua",
      { amount: 50000n, date: "2026-11-28", note: "grab", income: false },
    ],
    [
      "Grab 50k hqua",
      { amount: 50000n, date: "2026-11-28", note: "Grab", income: false },
    ],
    [
      "ăn tối 120k hôm kia",
      { amount: 120000n, date: "2026-11-27", note: "ăn tối", income: false },
    ],
    [
      "+ lương 25tr",
      { amount: 25_000_000n, date: TODAY, note: "lương", income: true },
    ],
    [
      "+thưởng 1tr5",
      { amount: 1_500_000n, date: TODAY, note: "thưởng", income: true },
    ],
    [
      "cơm 2 suất 70k",
      { amount: 70000n, date: TODAY, note: "cơm 2 suất", income: false },
    ],
    [
      "xăng 50 k 28/11",
      { amount: 50000n, date: "2026-11-28", note: "xăng", income: false },
    ],
    [
      "điện 1.234.000 05/11/2026",
      { amount: 1_234_000n, date: "2026-11-05", note: "điện", income: false },
    ],
    // Ngày/tháng sau hôm nay và không ghi năm → năm trước.
    [
      "quà 300k 25/12",
      { amount: 300000n, date: "2025-12-25", note: "quà", income: false },
    ],
    ["gửi xe", { amount: null, date: TODAY, note: "gửi xe", income: false }],
    ["", { amount: null, date: TODAY, note: "", income: false }],
  ])("%j", (text, expected) => {
    expect(parseQuickLine(text, TODAY)).toEqual(expected);
  });

  test("ngày không có thật thì giữ trong ghi chú", () => {
    expect(parseQuickLine("vé 31/02 100k", TODAY)).toMatchObject({
      date: TODAY,
      note: "vé 31/02",
      amount: 100000n,
    });
  });
});

describe("resolveQuickLine", () => {
  const hints: NoteHint[] = [
    { note: "cafe", categoryId: "food", kind: "expense", count: 5 },
    { note: "luong", categoryId: "salary", kind: "income", count: 3 },
  ];
  const line = (note: string, income = false) => ({
    amount: 1n,
    date: TODAY,
    note,
    income,
  });

  test("đoán danh mục chi theo ghi chú", () => {
    expect(resolveQuickLine(line("Cafe"), hints)).toEqual({
      type: "expense",
      categoryId: "food",
    });
  });
  test("ghi chú chỉ từng dùng cho khoản thu → khoản thu", () => {
    expect(resolveQuickLine(line("lương"), hints)).toEqual({
      type: "income",
      categoryId: "salary",
    });
  });
  test("dấu + luôn là khoản thu", () => {
    expect(resolveQuickLine(line("cafe", true), hints)).toEqual({
      type: "income",
      categoryId: null,
    });
  });
  test("không đoán được thì là khoản chi chưa có danh mục", () => {
    expect(resolveQuickLine(line("taxi"), hints)).toEqual({
      type: "expense",
      categoryId: null,
    });
  });
});

describe("formatVndShort", () => {
  test.each([
    [35000n, "35k"],
    [1500n, "1,5k"],
    [35250n, "35,25k"],
    [1_200_000n, "1,2tr"],
    [25_000_000n, "25tr"],
    [1_250_000_000n, "1.250tr"],
    [500n, "500 đ"],
    [1_234_567n, "1.234.567 đ"],
  ])("%s → %s", (input, expected) => {
    expect(formatVndShort(input)).toBe(expected);
  });
});
