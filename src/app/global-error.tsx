"use client";

/** Lỗi ở layout gốc: tự dựng trang tối giản (không có CSS chung của app). */
export default function GlobalError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0b1020",
          color: "#e6e8f0",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <title>Lỗi — Quản lý tài chính</title>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>Ứng dụng gặp lỗi</h1>
          <p style={{ opacity: 0.75 }}>
            Tải lại trang hoặc thử lại sau ít phút.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 12,
              padding: "8px 16px",
              borderRadius: 12,
              border: 0,
              background: "#7c3aed",
              color: "white",
              cursor: "pointer",
            }}
          >
            Thử lại
          </button>
        </div>
      </body>
    </html>
  );
}
