/** Dữ liệu xem trước gửi về trình duyệt (chỉ chuỗi/số thường, không bigint). */
export type PreviewRow = {
  key: string;
  line: number;
  /** "2026-11-08" */
  date: string;
  counterparty: string | null;
  description: string | null;
  type: "income" | "expense";
  /** "1.250.000 đ" */
  amount: string;
  duplicate: boolean;
  categoryId: string | null;
  /** Số tiền có dấu theo đồng ("-35000"), để tính lại số dư dự kiến khi bỏ ghép. */
  signedAmount: string;
  /** Giao dịch nhập tay khớp dòng này: mặc định ghép thay vì nhập thêm. */
  match: ManualInfo | null;
};

/** Giao dịch nhập tay hiển thị ở màn xem trước. */
export type ManualInfo = {
  /** "2026-11-08" */
  date: string;
  note: string | null;
  /** Danh mục, hoặc "Chuyển khoản A → B" */
  label: string;
  /** "−35.000 đ" */
  amount: string;
};

export type ImportPreview = {
  fileName: string;
  accountId: string;
  accountName: string;
  periodFrom: string;
  periodTo: string;
  opening: string;
  closing: string;
  totalDebit: string;
  totalCredit: string;
  /** Dòng sẽ tạo giao dịch mới (chưa tính dòng ghép). */
  newCount: number;
  matchedCount: number;
  duplicateCount: number;
  setsInitialBalance: boolean;
  balanceBefore: string;
  balanceAfter: string;
  matchesClosing: boolean;
  /** Số dư dự kiến và số dư cuối kỳ dạng số nguyên ("1250000"), để tính lại ở trình duyệt. */
  balanceAfterRaw: string;
  closingRaw: string;
  rows: PreviewRow[];
  /** Giao dịch nhập tay trong kỳ sao kê không khớp dòng nào: có thể gõ sai số tiền/ngày hoặc thiếu trên sao kê. */
  unmatchedManual: ManualInfo[];
};

export type PreviewResult =
  { ok: true; preview: ImportPreview } | { ok: false; error: string };

export type ImportSummary = {
  imported: number;
  /** Giao dịch nhập tay đã ghép với dòng sao kê. */
  merged: number;
  skipped: number;
  balanceAfter: string;
  closing: string;
  matchesClosing: boolean;
};

export type ImportResult =
  { ok: true; summary: ImportSummary } | { ok: false; error: string };
