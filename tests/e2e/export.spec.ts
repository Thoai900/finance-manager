import "dotenv/config";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { Client } from "pg";

const NOTE_PREFIX = "E2E CSV ";

async function withDb<T>(fn: (c: Client) => Promise<T>) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

test.afterAll(() =>
  withDb((c) =>
    c.query("DELETE FROM transactions WHERE note LIKE $1", [`${NOTE_PREFIX}%`]),
  ),
);

test("xuất CSV theo bộ lọc tìm kiếm: có BOM, đúng dòng, số tiền âm cho khoản chi", async ({
  page,
}, info) => {
  const note = `${NOTE_PREFIX}${info.project.name} ${Date.now()}`;
  await withDb(async (c) => {
    const { rows } = await c.query(
      "SELECT id FROM accounts WHERE name = 'Techcombank' LIMIT 1",
    );
    await c.query(
      `INSERT INTO transactions (id, type, amount, account_id, occurred_at, note, search_text, updated_at)
       VALUES ($1, 'expense', 67890, $2, now(), $3, lower($3), now())`,
      [`e2e_csv_${Date.now()}`, rows[0].id, note],
    );
  });

  await page.goto("/transactions?q=" + encodeURIComponent(note));
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Xuất CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^giao-dich-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const text = await readFile(await download.path(), "utf8");
  expect(text.startsWith(String.fromCharCode(0xfeff))).toBe(true);
  const lines = text.slice(1).trimEnd().split("\r\n");
  expect(lines[0]).toBe(
    "Ngày,Loại,Số tiền,Ví,Ví nhận,Danh mục,Danh mục con,Ghi chú,Đối tác,Nội dung sao kê,Nguồn",
  );
  expect(lines).toHaveLength(2); // chỉ dòng khớp bộ lọc
  expect(lines[1]).toContain(`,Chi,-67890,Techcombank,`);
  expect(lines[1]).toContain(note);
});
