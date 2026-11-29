// Tiền VND lưu dạng bigint (đơn vị đồng). Không dùng số thực.

const groupFormatter = new Intl.NumberFormat("vi-VN");

/** 1250000n → "1.250.000 đ" (font Geist không có ký tự "₫" nên dùng "đ"). */
export function formatVnd(amount: bigint | number): string {
  const value = typeof amount === "bigint" ? amount : BigInt(amount);
  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  return `${sign}${groupFormatter.format(abs)} đ`;
}

/** Chỉ nhóm nghìn, không có ký hiệu tiền: 1250000n → "1.250.000". Dùng làm giá trị sẵn trong ô nhập. */
export function formatVndPlain(amount: bigint): string {
  const sign = amount < 0n ? "-" : "";
  return sign + groupFormatter.format(amount < 0n ? -amount : amount);
}

const PLAIN = /^\d+$/;
const DOT_GROUPED = /^\d{1,3}(\.\d{3})+$/;
const COMMA_GROUPED = /^\d{1,3}(,\d{3})+$/;

/**
 * Đọc số tiền người dùng gõ hoặc từ sao kê. Nhận:
 * "1250000", "1.250.000", "1,250,000", "1 250 000", có thể kèm "đ", "₫", "VND", dấu "-" hoặc "(...)" cho số âm.
 * Trả về null nếu không hợp lệ (VND không có phần thập phân, nên "1.5" hay "1,25" là không hợp lệ).
 */
export function parseVnd(input: string): bigint | null {
  let s = input.trim().replace(/\s+/g, "");
  s = s.replace(/(đ|₫|vnd|vnđ)$/i, "");
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  } else if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1);
  }
  if (!PLAIN.test(s) && !DOT_GROUPED.test(s) && !COMMA_GROUPED.test(s))
    return null;
  const value = BigInt(s.replace(/[.,]/g, ""));
  return negative ? -value : value;
}

const UNITS: [RegExp, bigint][] = [
  [/^(k|nghin|ngan)$/, 1_000n],
  [/^(tr|trieu)$/, 1_000_000n],
  [/^(ty)$/, 1_000_000_000n],
];
// "35k", "1,5tr", "1.5tr", "1tr2" (= 1,2 triệu), "1k5" (= 1.500). Chữ đã bỏ dấu.
const SHORTHAND = /^(\d+)(?:[.,](\d+))?([a-z]+)(\d*)$/;

/**
 * Số tiền gõ tay trong form giao dịch: mọi dạng `parseVnd` nhận, thêm cách viết tắt
 * "35k", "1tr2", "1,5tr", "2 triệu", "1 tỷ". Trả null nếu không hợp lệ hoặc lẻ dưới 1 đồng.
 */
export function parseAmountInput(input: string): bigint | null {
  const exact = parseVnd(input);
  if (exact !== null) return exact;
  const s = input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, "");
  const m = SHORTHAND.exec(s);
  if (!m) return null;
  const [, whole, decimal, unitText, trailing] = m;
  if (decimal && trailing) return null; // "1,5tr2" không rõ nghĩa
  const unit = UNITS.find(([re]) => re.test(unitText))?.[1];
  if (!unit) return null;
  const fraction = decimal ?? trailing;
  let value = BigInt(whole) * unit;
  if (fraction) {
    const scale = 10n ** BigInt(fraction.length);
    const part = BigInt(fraction) * unit;
    if (part % scale !== 0n) return null;
    value += part / scale;
  }
  return value;
}

/**
 * Số tiền gọn cho nhãn nút: 35000n → "35k", 1500n → "1,5k", 1200000n → "1,2tr".
 * Chỉ rút gọn khi giữ đúng giá trị với tối đa 3 chữ số lẻ; còn lại dùng "1.234.567 đ".
 */
export function formatVndShort(amount: bigint): string {
  for (const [unit, suffix] of [
    [1_000_000n, "tr"],
    [1_000n, "k"],
  ] as const) {
    if (amount < unit) continue;
    const whole = amount / unit;
    const rest = (amount % unit)
      .toString()
      .padStart(unit.toString().length - 1, "0");
    const decimals = rest.replace(/0+$/, "");
    if (decimals.length > 3) break;
    return `${groupFormatter.format(whole)}${decimals ? `,${decimals}` : ""}${suffix}`;
  }
  return formatVnd(amount);
}
