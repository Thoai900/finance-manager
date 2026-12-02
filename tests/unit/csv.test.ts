import { describe, expect, it } from "vitest";
import { BOM, csvCell, toCsv } from "@/lib/csv";

describe("csvCell", () => {
  it("để nguyên giá trị thường", () => {
    expect(csvCell("Cà phê")).toBe("Cà phê");
    expect(csvCell(50000n)).toBe("50000");
    expect(csvCell(-1200)).toBe("-1200");
  });

  it("ô trống cho null/undefined", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });

  it("bọc ngoặc kép khi có dấu phẩy, ngoặc kép, xuống dòng", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('nói "chào"')).toBe('"nói ""chào"""');
    expect(csvCell("dòng 1\ndòng 2")).toBe('"dòng 1\ndòng 2"');
  });

  it("chặn công thức Excel trong chữ (CSV injection)", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+84 123")).toBe("'+84 123");
    expect(csvCell("-abc")).toBe("'-abc");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("\tx")).toBe("'\tx");
  });

  it("không đụng vào số âm", () => {
    expect(csvCell(-50000n)).toBe("-50000");
  });
});

describe("toCsv", () => {
  it("có BOM, dòng tiêu đề, xuống dòng CRLF", () => {
    const csv = toCsv(
      ["Ngày", "Số tiền"],
      [
        ["2026-11-01", -50000n],
        ["2026-11-02", 1000n],
      ],
    );
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.slice(1)).toBe(
      "Ngày,Số tiền\r\n2026-11-01,-50000\r\n2026-11-02,1000\r\n",
    );
  });
});
