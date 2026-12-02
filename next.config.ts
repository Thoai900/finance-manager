import type { NextConfig } from "next";

/** Header bảo mật cho mọi trang (HSTS do Vercel tự thêm trên HTTPS). */
const SECURITY_HEADERS = [
  // Không cho nhúng app vào iframe của trang khác (chống clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Trình duyệt không được đoán kiểu file (vd. coi CSV là HTML).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Không gửi đường dẫn đầy đủ (có thể chứa bộ lọc tìm kiếm) sang trang khác.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // File sao kê tối đa 5 MB (kiểm tra trong app) + phần đầu multipart.
    serverActions: { bodySizeLimit: "6mb" },
  },
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
