import { describe, expect, test } from "vitest";
import { pickTopCategoryIds } from "@/lib/top-categories";

const tree = [
  { id: "food", kind: "expense" as const, children: [{ id: "coffee" }] },
  { id: "home", kind: "expense" as const, children: [] },
  { id: "travel", kind: "expense" as const, children: [] },
  { id: "salary", kind: "income" as const, children: [] },
];

describe("pickTopCategoryIds", () => {
  test("dùng nhiều nhất trước, theo loại, kể cả danh mục con; thiếu thì bù danh mục gốc", () => {
    expect(pickTopCategoryIds(["coffee", "salary", "travel"], tree, 3)).toEqual(
      {
        expense: ["coffee", "travel", "food"],
        income: ["salary"],
      },
    );
  });

  test("bỏ id lạ và id trùng; không vượt giới hạn", () => {
    expect(pickTopCategoryIds(["x", "home", "home"], tree, 2)).toEqual({
      expense: ["home", "food"],
      income: ["salary"],
    });
  });
});
