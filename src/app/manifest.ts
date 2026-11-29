import type { MetadataRoute } from "next";

/**
 * Cài app lên màn hình chính (PWA). Không có service worker: app luôn cần mạng để đọc dữ liệu mới.
 * Lối tắt "Thêm giao dịch" (nhấn giữ biểu tượng app) mở thẳng hộp thoại thêm nhanh qua `?add=1`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quản lý tài chính",
    short_name: "Tài chính",
    description: "Quản lý thu chi cá nhân",
    lang: "vi",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0b1020",
    theme_color: "#0b1020",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Thêm giao dịch",
        short_name: "Thêm",
        url: "/dashboard?add=1",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
