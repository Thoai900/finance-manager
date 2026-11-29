import { normalizeVn } from "./vn-text";

/** Một ghi chú đã từng nhập (đã chuẩn hoá) và danh mục hay đi kèm nó nhất. */
export type NoteHint = {
  note: string;
  categoryId: string;
  kind: "income" | "expense";
  count: number;
};

/**
 * Gợi ý danh mục cho ghi chú đang gõ, dựa trên các lần nhập trước cùng loại thu/chi.
 * Khớp đúng ghi chú trước; nếu không có thì lấy ghi chú bắt đầu bằng chữ đang gõ và dùng nhiều nhất.
 * Cần gõ ít nhất 2 ký tự.
 */
export function suggestCategoryFromNote(
  typed: string,
  hints: NoteHint[],
  kind: "income" | "expense",
): string | null {
  const text = normalizeVn(typed);
  if (text.length < 2) return null;
  const sameKind = hints.filter((h) => h.kind === kind);
  const exact = sameKind.find((h) => h.note === text);
  if (exact) return exact.categoryId;
  let best: NoteHint | null = null;
  for (const h of sameKind) {
    if (h.note.startsWith(text) && (!best || h.count > best.count)) best = h;
  }
  return best?.categoryId ?? null;
}
