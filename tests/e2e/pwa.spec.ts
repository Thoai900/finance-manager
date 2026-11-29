import { expect, test } from "@playwright/test";

test("manifest và biểu tượng tải được khi chưa đăng nhập", async ({
  playwright,
  baseURL,
}) => {
  // Không dùng cookie phiên mặc định của bộ test.
  const anon = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  const res = await anon.get("/manifest.webmanifest", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  const manifest = await res.json();
  expect(manifest).toMatchObject({
    start_url: "/dashboard",
    display: "standalone",
    shortcuts: [{ name: "Thêm giao dịch", url: "/dashboard?add=1" }],
  });
  for (const icon of manifest.icons) {
    const r = await anon.get(icon.src, { maxRedirects: 0 });
    expect(r.status(), icon.src).toBe(200);
    expect(r.headers()["content-type"]).toBe("image/png");
  }
  // Trang của app vẫn chặn khi chưa đăng nhập.
  expect((await anon.get("/dashboard", { maxRedirects: 0 })).status()).toBe(
    307,
  );
  await anon.dispose();
});

test("lối tắt ?add=1 mở hộp thoại thêm giao dịch và bỏ tham số khỏi URL", async ({
  page,
}) => {
  await page.goto("/dashboard?add=1");
  await expect(
    page.getByRole("dialog", { name: "Thêm giao dịch" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});
