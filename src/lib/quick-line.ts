// Nhập một dòng: "cafe 35k hôm qua", "+ lương 25tr", "grab 50k 28/11".
import { parseAmountInput } from "./money";
import { type NoteHint, suggestCategoryFromNote } from "./note-hint";
import { normalizeVn } from "./vn-text";

export type QuickLine = {
  amount: bigint | null;
  /** "2026-11-28" */
  date: string;
  note: string;
  /** Dòng bắt đầu bằng "+": khoản thu. */
  income: boolean;
};

const DAY_WORDS: Record<string, number> = {
  "hom nay": 0,
  hnay: 0,
  homnay: 0,
  "hom qua": -1,
  hqua: -1,
  homqua: -1,
  "hom kia": -2,
  hkia: -2,
  homkia: -2,
};
const UNIT_WORDS = new Set(["k", "nghin", "ngan", "tr", "trieu", "ty"]);
const DMY = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?$/;

function shiftIso(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "28/11" → ngày gần nhất không sau hôm nay; "28/11/2026" giữ nguyên. Ngày không có thật → null. */
function parseDmy(text: string, today: string): string | null {
  const m = DMY.exec(text);
  if (!m) return null;
  const [, d, mo, y] = m;
  const year = y
    ? y.length === 2
      ? 2000 + Number(y)
      : Number(y)
    : Number(today.slice(0, 4));
  const iso = `${year}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso)
    return null;
  if (!y && iso > today) return `${year - 1}${iso.slice(4)}`;
  return iso;
}

/**
 * Tách số tiền, ngày và ghi chú từ một dòng. Có nhiều số thì ưu tiên số có đơn vị ("70k")
 * hoặc từ 1.000 trở lên, lấy số cuối cùng; các số còn lại thuộc về ghi chú ("cơm 2 suất 70k").
 */
export function parseQuickLine(text: string, today: string): QuickLine {
  let rest = text.trim();
  const income = rest.startsWith("+");
  if (income) rest = rest.slice(1).trim();
  const tokens = rest ? rest.split(/\s+/) : [];

  type Part = {
    text: string;
    amount?: bigint;
    strong?: boolean;
    date?: string;
  };
  const parts: Part[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const n = normalizeVn(tok);
    const next = tokens[i + 1];
    const pair = next ? `${n} ${normalizeVn(next)}` : "";
    if (pair in DAY_WORDS) {
      parts.push({
        text: `${tok} ${next}`,
        date: shiftIso(today, DAY_WORDS[pair]),
      });
      i++;
      continue;
    }
    if (n in DAY_WORDS) {
      parts.push({ text: tok, date: shiftIso(today, DAY_WORDS[n]) });
      continue;
    }
    const dmy = parseDmy(tok, today);
    if (dmy) {
      parts.push({ text: tok, date: dmy });
      continue;
    }
    if (
      next &&
      /^\d+([.,]\d+)?$/.test(tok) &&
      UNIT_WORDS.has(normalizeVn(next))
    ) {
      const amount = parseAmountInput(tok + next);
      if (amount !== null && amount > 0n) {
        parts.push({ text: `${tok} ${next}`, amount, strong: true });
        i++;
        continue;
      }
    }
    const amount = parseAmountInput(tok);
    if (amount !== null && amount > 0n) {
      parts.push({
        text: tok,
        amount,
        strong: /[a-z]/.test(n) || amount >= 1000n,
      });
      continue;
    }
    parts.push({ text: tok });
  }

  const amounts = parts.filter((p) => p.amount !== undefined);
  const chosen = amounts.filter((p) => p.strong).at(-1) ?? amounts.at(-1);
  const dateParts = parts.filter((p) => p.date);
  return {
    amount: chosen?.amount ?? null,
    date: dateParts.at(-1)?.date ?? today,
    note: parts
      .filter((p) => p !== chosen && !p.date)
      .map((p) => p.text)
      .join(" "),
    income,
  };
}

/** Loại thu/chi và danh mục cho một dòng: "+" là thu; không thì đoán theo ghi chú đã từng nhập. */
export function resolveQuickLine(
  line: QuickLine,
  hints: NoteHint[],
): { type: "income" | "expense"; categoryId: string | null } {
  if (line.income)
    return {
      type: "income",
      categoryId: suggestCategoryFromNote(line.note, hints, "income"),
    };
  const expense = suggestCategoryFromNote(line.note, hints, "expense");
  if (expense) return { type: "expense", categoryId: expense };
  const income = suggestCategoryFromNote(line.note, hints, "income");
  if (income) return { type: "income", categoryId: income };
  return { type: "expense", categoryId: null };
}
