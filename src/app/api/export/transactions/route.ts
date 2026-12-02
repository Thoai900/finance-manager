import type { NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { todayVnIso } from "@/lib/dates";
import { EXPORT_HEADER, exportTransactionRows } from "@/server/queries/export";
import { parseTxFilters } from "@/server/queries/transactions";

/** Tải CSV giao dịch theo cùng bộ lọc với trang Giao dịch (?from=&to=&account=...). */
export async function GET(request: NextRequest) {
  const filters = parseTxFilters(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const rows = await exportTransactionRows(filters); // requireOwner bên trong
  return new Response(toCsv(EXPORT_HEADER, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="giao-dich-${todayVnIso()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
