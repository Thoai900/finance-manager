/** Khung xương khi chuyển trang, trước khi dữ liệu về. */
export default function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="animate-pulse">
      <div className="mb-6 h-8 w-40 rounded-lg bg-fg/10" />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass h-24 rounded-2xl" />
        ))}
      </div>
      <div className="glass-strong h-72 rounded-2xl" />
    </div>
  );
}
