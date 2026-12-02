export type CsvValue = string | number | bigint | null | undefined;

/** Ký tự BOM đầu file: nhờ nó Excel đọc CSV là UTF-8 (đúng tiếng Việt). */
export const BOM = String.fromCharCode(0xfeff);

/** Ký tự đầu khiến Excel/Sheets hiểu ô chữ thành công thức (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/;

/** Một ô CSV: chặn công thức ở ô chữ, bọc ngoặc kép khi cần. */
export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (typeof value === "string" && FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/** CSV UTF-8 có BOM, xuống dòng CRLF. */
export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}
