import "dotenv/config";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { db } from "@/lib/db";
import { exportTransactionRows } from "@/server/queries/export";
import { parseTxFilters } from "@/server/queries/transactions";

vi.mock("@/server/auth-guard", () => ({
  requireOwner: async () => ({ email: "owner@test" }),
}));

const P = "__test_export__";
let bank: string;
let cash: string;

beforeEach(async () => {
  bank = (await db.account.create({ data: { name: P + "Bank", type: "bank" } }))
    .id;
  cash = (await db.account.create({ data: { name: P + "Cash", type: "cash" } }))
    .id;
  const food = await db.category.create({
    data: { name: P + "Food", kind: "expense" },
  });
  const coffee = await db.category.create({
    data: { name: P + "Coffee", kind: "expense", parentId: food.id },
  });
  const add = (data: Parameters<typeof db.transaction.create>[0]["data"]) =>
    db.transaction.create({ data });
  // 23:30 ngày 31/12/2037 giờ VN = 16:30 UTC → ngày VN là 2037-12-31.
  await add({
    type: "expense",
    amount: 45000n,
    accountId: bank,
    categoryId: coffee.id,
    occurredAt: new Date("2037-12-31T16:30:00Z"),
    note: "=cmd",
  });
  await add({
    type: "income",
    amount: 1000n,
    accountId: bank,
    occurredAt: new Date("2037-12-30T03:00:00Z"),
  });
  await add({
    type: "transfer",
    amount: 200n,
    accountId: bank,
    toAccountId: cash,
    occurredAt: new Date("2038-01-02T03:00:00Z"),
  });
});

afterEach(async () => {
  await db.transaction.deleteMany({
    where: { account: { name: { startsWith: P } } },
  });
  await db.account.deleteMany({ where: { name: { startsWith: P } } });
  await db.category.deleteMany({
    where: { name: { startsWith: P }, parentId: { not: null } },
  });
  await db.category.deleteMany({ where: { name: { startsWith: P } } });
});

afterAll(() => db.$disconnect());

test("xuất theo bộ lọc, cũ nhất trước, số tiền có dấu, ngày theo giờ VN", async () => {
  const rows = await exportTransactionRows(
    parseTxFilters({ account: bank, from: "2037-12-01", to: "2037-12-31" }),
  );
  expect(rows).toEqual([
    [
      "2037-12-30",
      "Thu",
      1000n,
      P + "Bank",
      undefined,
      undefined,
      null,
      null,
      null,
      null,
      "Nhập tay",
    ],
    [
      "2037-12-31",
      "Chi",
      -45000n,
      P + "Bank",
      undefined,
      P + "Food",
      P + "Coffee",
      "=cmd",
      null,
      null,
      "Nhập tay",
    ],
  ]);
});

test("chuyển khoản hiện ví nhận; lọc theo ví nhận cũng ra", async () => {
  const rows = await exportTransactionRows(parseTxFilters({ account: cash }));
  expect(rows).toHaveLength(1);
  expect(rows[0].slice(0, 5)).toEqual([
    "2038-01-02",
    "Chuyển khoản",
    200n,
    P + "Bank",
    P + "Cash",
  ]);
});
