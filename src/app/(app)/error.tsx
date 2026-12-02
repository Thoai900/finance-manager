"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassCard } from "@/components/glass/glass-card";

/** Lỗi bất ngờ trong một trang: báo nhẹ nhàng, cho thử lại, giữ nguyên thanh điều hướng. */
export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // Chỉ ghi mã lỗi (digest) để đối chiếu log server, không ghi dữ liệu tài chính.
  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";
  useEffect(() => {
    console.error("Lỗi trang", digest || error);
  }, [digest, error]);

  return (
    <GlassCard strong className="flex flex-col items-start gap-4">
      <AlertTriangle className="size-6 text-expense" aria-hidden />
      <div>
        <h1 className="text-lg font-semibold">Có lỗi khi tải trang này</h1>
        <p className="text-fg-muted">
          Có thể do mạng hoặc database đang khởi động lại. Thử lại sau vài giây.
        </p>
        {digest ? (
          <p className="mt-1 text-xs text-fg-muted">Mã lỗi: {digest}</p>
        ) : null}
      </div>
      <GlassButton variant="primary" onClick={() => retry()}>
        Thử lại
      </GlassButton>
    </GlassCard>
  );
}
