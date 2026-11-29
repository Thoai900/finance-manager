import { describe, expect, test } from "vitest";
import { type NoteHint, suggestCategoryFromNote } from "@/lib/note-hint";

const hints: NoteHint[] = [
  { note: "ca phe", categoryId: "food", kind: "expense", count: 3 },
  { note: "ca phe sang", categoryId: "drink", kind: "expense", count: 10 },
  { note: "grab", categoryId: "transport", kind: "expense", count: 5 },
  { note: "grab food", categoryId: "food", kind: "expense", count: 1 },
  { note: "luong", categoryId: "salary", kind: "income", count: 6 },
];

describe("suggestCategoryFromNote", () => {
  test("khớp đúng ghi chú được ưu tiên, không phân biệt dấu/hoa thường", () => {
    expect(suggestCategoryFromNote("Cà phê", hints, "expense")).toBe("food");
    expect(suggestCategoryFromNote("  GRAB ", hints, "expense")).toBe(
      "transport",
    );
  });

  test("không khớp đúng thì lấy ghi chú cùng phần đầu, dùng nhiều nhất", () => {
    expect(suggestCategoryFromNote("ca p", hints, "expense")).toBe("drink");
    expect(suggestCategoryFromNote("gr", hints, "expense")).toBe("transport");
  });

  test("chỉ gợi ý danh mục cùng loại thu/chi", () => {
    expect(suggestCategoryFromNote("luong", hints, "expense")).toBeNull();
    expect(suggestCategoryFromNote("lương", hints, "income")).toBe("salary");
  });

  test("quá ngắn hoặc không có lịch sử thì không gợi ý", () => {
    expect(suggestCategoryFromNote("c", hints, "expense")).toBeNull();
    expect(suggestCategoryFromNote("taxi", hints, "expense")).toBeNull();
  });
});
