"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/actions/result";

/**
 * Gửi form tới Server Action mà không tự xoá dữ liệu đã nhập khi có lỗi
 * (React tự reset form nếu dùng `<form action>`).
 * `onSuccess` nhận kết quả và nút đã bấm để gửi form (nếu có).
 */
export function useActionForm<R extends ActionResult>(
  action: (formData: FormData) => Promise<R>,
  onSuccess: (
    result: Extract<R, { ok: true }>,
    submitter: HTMLElement | null,
  ) => void,
) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        setError(null);
        onSuccess(result as Extract<R, { ok: true }>, submitter);
      } else {
        setError(result.error);
      }
    });
  }

  return { onSubmit, error, pending };
}
