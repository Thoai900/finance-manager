import "dotenv/config";
import { expect, type Page, test } from "@playwright/test";
import { Client } from "pg";
import { parseVnd } from "../../src/lib/money";

const NOTE_PREFIX = "E2E ";

// Dọn giao dịch test kể cả khi test lỗi giữa chừng. Dùng pg trực tiếp vì Prisma Client là ESM.
test.afterAll(async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query("DELETE FROM transactions WHERE note LIKE $1", [
    `${NOTE_PREFIX}%`,
  ]);
  await client.end();
});

async function techcombankBalance(page: Page) {
  await page.goto("/settings/accounts", { waitUntil: "networkidle" });
  // React có thể giữ nội dung mới trong vùng ẩn vài trăm ms trước khi hiện: chờ chỉ còn một bản.
  const balance = page
    .locator("li", { hasText: "Techcombank" })
    .getByTestId("balance");
  await expect(balance).toHaveCount(1);
  const text = await balance.innerText();
  const value = parseVnd(text);
  expect(value).not.toBeNull();
  return value!;
}

test("thêm khoản chi làm số dư giảm đúng số tiền, xoá thì trả lại", async ({
  page,
}, info) => {
  const note = `${NOTE_PREFIX}${info.project.name} ${Date.now()}`;
  const before = await techcombankBalance(page);

  await page.goto("/transactions");
  await page.getByRole("button", { name: "Thêm giao dịch" }).click();
  const dialog = page.getByRole("dialog", { name: "Thêm giao dịch" });
  await dialog.getByLabel("Số tiền (đ)").fill("12.345");
  await dialog
    .getByRole("combobox", { name: "Ví", exact: true })
    .selectOption({ label: "Techcombank" });
  await dialog
    .getByRole("combobox", { name: "Danh mục khác" })
    .selectOption({ label: "Ăn uống" });
  await dialog.getByLabel("Ghi chú").fill(note);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole("button", { name: new RegExp(note) });
  await expect(row).toContainText("−12.345 đ");
  expect(await techcombankBalance(page)).toBe(before - 12345n);

  await page.goto("/transactions?q=" + encodeURIComponent(note));
  await page.getByRole("button", { name: new RegExp(note) }).click();
  await page
    .getByRole("dialog", { name: "Sửa giao dịch" })
    .getByRole("button", { name: "Xoá" })
    .click();
  await page
    .getByRole("dialog", { name: "Xoá giao dịch?" })
    .getByRole("button", { name: "Xoá giao dịch" })
    .click();
  await expect(
    page.getByRole("button", { name: new RegExp(note) }),
  ).toHaveCount(0);
  expect(await techcombankBalance(page)).toBe(before);
});

test("nhập nhanh: phím N, gõ tắt 35k, nút danh mục, lưu & thêm tiếp, hoàn tác", async ({
  page,
}, info) => {
  const note = `${NOTE_PREFIX}nhanh ${info.project.name} ${Date.now()}`;
  await page.goto("/dashboard");

  // Máy tính mở bằng phím N; điện thoại bấm nút "+" ở thanh điều hướng dưới.
  if (info.project.name === "desktop") {
    await page.locator("body").click();
    await page.keyboard.press("n");
  } else {
    await page.getByRole("button", { name: "Thêm giao dịch" }).click();
  }
  const dialog = page.getByRole("dialog", { name: "Thêm giao dịch" });
  const amount = dialog.getByLabel("Số tiền (đ)");
  // Máy tính: focus ô nhập một dòng; điện thoại: focus ô số tiền (bàn phím số).
  await expect(
    info.project.name === "desktop"
      ? dialog.getByLabel("Nhập nhanh một dòng")
      : amount,
  ).toBeFocused();

  await amount.fill("35");
  await dialog.getByRole("button", { name: "Thêm k (nghìn)" }).click();
  await expect(amount).toHaveValue("35k");
  await expect(dialog.getByText("= 35.000 đ")).toBeVisible();
  await dialog.locator("label", { hasText: /^Ăn uống$/ }).click();
  await dialog.getByLabel("Ghi chú").fill(note);
  await dialog.getByRole("button", { name: "Lưu & thêm tiếp" }).click();

  // Form làm mới để nhập khoản tiếp theo; thông báo có nút Hoàn tác.
  const status = page.getByRole("status");
  await expect(status).toContainText("Đã lưu −35.000 đ · Ăn uống");
  await expect(dialog).toBeVisible();
  await expect(amount).toHaveValue("");
  await expect(amount).toBeFocused();

  // Ghi chú đã dùng → tự chọn lại danh mục; Enter trong ô ghi chú = Lưu.
  await amount.fill("1tr2");
  await dialog.getByLabel("Ghi chú").fill(note);
  await expect(dialog.getByRole("radio", { name: "Ăn uống" })).toBeChecked();
  await dialog.getByLabel("Ghi chú").press("Enter");
  await expect(dialog).toBeHidden();
  await expect(status).toContainText("Đã lưu −1.200.000 đ · Ăn uống");

  await page.goto("/transactions?q=" + encodeURIComponent(note));
  await expect(
    page.getByRole("button", { name: new RegExp(note) }),
  ).toHaveCount(2);

  // Hoàn tác khoản vừa lưu bằng nút trên thông báo.
  await page.locator("body").click();
  if (info.project.name === "desktop") await page.keyboard.press("n");
  else await page.getByRole("button", { name: "Thêm giao dịch" }).click();
  await amount.fill("1k5");
  await dialog.locator("label", { hasText: /^Ăn uống$/ }).click();
  await dialog.getByLabel("Ghi chú").fill(note);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: new RegExp(note) }),
  ).toHaveCount(3);
  await status.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(status).toContainText("Đã hoàn tác");
  await expect(
    page.getByRole("button", { name: new RegExp(note) }),
  ).toHaveCount(2);
});

test("nhập một dòng, chuyển phần thiếu xuống form, rồi lưu ngay bằng mẫu một chạm", async ({
  page,
}, info) => {
  const note = `${NOTE_PREFIX}dong ${info.project.name} ${Date.now()}`;
  const dialog = page.getByRole("dialog", { name: "Thêm giao dịch" });
  const line = dialog.getByLabel("Nhập nhanh một dòng");
  const status = page.getByRole("status");
  const rows = () => page.getByRole("button", { name: new RegExp(note) });
  const open = async () => {
    await page.getByRole("button", { name: "Thêm giao dịch" }).click();
    await expect(dialog).toBeVisible();
  };

  await page.goto("/transactions?q=" + encodeURIComponent(note));
  await open();

  // Ghi chú mới: chưa đoán được danh mục → Enter chuyển xuống form.
  await line.fill(`${note} 40k`);
  await expect(dialog.getByText(/chưa đoán được danh mục/)).toBeVisible();
  await line.press("Enter");
  await expect(dialog.getByLabel("Số tiền (đ)")).toHaveValue("40.000");
  await expect(dialog.getByLabel("Ghi chú")).toHaveValue(note);
  await dialog.locator("label", { hasText: /^Ăn uống$/ }).click();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toBeHidden();

  // Lần sau: đoán được danh mục theo ghi chú → Enter lưu ngay, ô trống lại, hộp thoại vẫn mở.
  await open();
  await line.fill(`${note} 40k hôm qua`);
  await expect(dialog.getByText(/Ăn uống .* Enter để lưu/)).toBeVisible();
  await line.press("Enter");
  await expect(status).toContainText("Đã lưu −40.000 đ · Ăn uống");
  await expect(line).toHaveValue("");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(rows()).toHaveCount(2);

  // Đã lặp lại 2 lần → thành mẫu "Lưu ngay"; một chạm là lưu, có Hoàn tác.
  await open();
  const template = dialog.getByRole("button", {
    name: new RegExp(`^Lưu ngay: ${note}, 40\\.000 đ`),
  });
  await template.click();
  await expect(dialog).toBeHidden();
  await expect(status).toContainText(`Đã lưu −40.000 đ · ${note}`);
  await expect(rows()).toHaveCount(3);
  await status.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(rows()).toHaveCount(2);
});
