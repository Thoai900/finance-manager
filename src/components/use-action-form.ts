"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/server/actions/result";
import { toast } from "./toast";

/**
 * Gửi form tới Server Action mà không tự xoá dữ liệu đã nhập khi có lỗi
 * (React tự reset form nếu dùng `<form action>`).
 */
export function useActionForm(
  action: (formData: FormData) => Promise<ActionResult>,
  onSuccess: () => void,
  successMessage = "Đã lưu",
) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        setError(null);
        onSuccess();
        toast(successMessage);
      } else {
        setError(result.error);
      }
    });
  }

  return { onSubmit, error, pending };
}
