# Quản lý tài chính

Web app quản lý thu chi cá nhân. Kế hoạch chi tiết: [PLAN.md](PLAN.md).

## Chạy trên máy

Cần Node.js 22 và PostgreSQL 16.

```bash
cp .env.example .env        # điền DATABASE_URL, AUTH_SECRET, OWNER_EMAIL...
npm install                 # tự chạy prisma generate
npx prisma migrate dev      # tạo bảng trong database
npm run dev                 # mở http://localhost:3000
```

## Lệnh kiểm tra

```bash
npm run format:check   # định dạng code (Prettier)
npm run lint           # ESLint
npm run typecheck      # TypeScript
npm test               # Vitest (cần database đang chạy)
npm run build          # build production
```

CI trên GitHub Actions chạy đủ các lệnh trên mỗi lần push.

## Biến môi trường

| Biến                                   | Ý nghĩa                                                            |
| -------------------------------------- | ------------------------------------------------------------------ |
| `DATABASE_URL`                         | Chuỗi kết nối PostgreSQL (Neon khi chạy thật)                      |
| `AUTH_SECRET`                          | Khoá mã hoá cookie đăng nhập (`openssl rand -base64 32`)           |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Mã OAuth của Google Cloud Console                                  |
| `OWNER_EMAIL`                          | Email Google duy nhất được vào app; để trống thì không ai vào được |

Địa chỉ chuyển hướng cần khai báo trong Google Cloud Console: `https://<tên-miền>/api/auth/callback/google`.

## Triển khai (đang chạy)

- **Hosting:** Vercel, tự deploy mỗi lần push lên nhánh production (nhánh mặc định của repo). Lệnh build `vercel-build` chạy `prisma migrate deploy` trước `next build`.
- **Database:** Neon (Postgres, vùng Singapore). Dùng chuỗi kết nối trực tiếp (không qua pooler) để `prisma migrate` chạy được; thêm `sslmode=verify-full`.
- **Đăng nhập:** Google Cloud → Google Auth Platform → Clients. Cần khai báo cả 2 địa chỉ callback: `http://localhost:3000/api/auth/callback/google` và `https://<tên-miền>/api/auth/callback/google`. App đang ở chế độ "Testing": chỉ tài khoản trong danh sách Test users (hoặc chủ project) đăng nhập được.
- Biến môi trường trên Vercel giống hệt `.env` (5 biến ở bảng trên).

## Dữ liệu & sao lưu

- **Xuất CSV:** Cài đặt → "Xuất toàn bộ giao dịch", hoặc nút "Xuất CSV" ở trang Giao dịch (theo bộ lọc đang chọn). File UTF-8 có BOM nên Excel mở đúng tiếng Việt; số tiền có dấu (chi là số âm).
- **Neon:** gói miễn phí giữ lịch sử để khôi phục trong thời gian ngắn; nên xuất CSV định kỳ để có bản sao riêng.
- **Chạy test:** test integration ghi dữ liệu (có tiền tố riêng và tự dọn) vào database trong `DATABASE_URL`. Khi đã có dữ liệu thật, nên tạo nhánh `dev` trên Neon và trỏ `.env` trên máy vào nhánh đó.

## Bảo mật

- Chỉ `OWNER_EMAIL` vào được; `requireOwner()` (`src/server/auth-guard.ts`) chạy ở đầu mọi hàm đọc dữ liệu, mọi Server Action và route xuất CSV. Cookie giả mạo bị từ chối.
- Header bảo mật cho mọi trang (`next.config.ts`): chống nhúng iframe, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- File CSV chặn công thức Excel ở ô chữ (CSV injection).
- Không lưu file sao kê gốc; không ghi số tiền hay nội dung giao dịch vào log. Trang lỗi chỉ hiện mã lỗi.
