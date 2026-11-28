import {
  buildExecutiveReport,
  downloadBlob,
  type ReportCoverMetadata,
  type ReportPart,
  type ReportPartColumn,
} from "./report-generator";

export function printReport(title: string) {
  const previousTitle = document.title;
  document.title = title;
  window.print();
  window.setTimeout(() => {
    document.title = previousTitle;
  }, 500);
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Executive Excel Export:
 * Upgraded to generate a multi-sheet, template-styled .xlsx booklet
 * matching report_template.xlsx (Cover + Table of Contents + Section Divider + Data Sheet).
 */
export async function downloadExcelSheet(
  fileName: string,
  title: string,
  headers: string[],
  rows: Array<Array<unknown>>
) {
  try {
    // Detect currency from fileName or headers
    let currency: "EUR" | "USD" | "EGP" = "USD";
    const lowerName = fileName.toLowerCase();
    if (lowerName.includes("egp")) {
      currency = "EGP";
    } else if (lowerName.includes("eur")) {
      currency = "EUR";
    }

    // Map headers to ReportPartColumns
    let productLineColKey: string | undefined = undefined;
    let amountColKey: string | undefined = undefined;

    const columns: ReportPartColumn[] = headers.map((h, colIdx) => {
      const lower = h.toLowerCase();
      const key = `col_${colIdx}`;

      if (lower.includes("product line") || lower.includes("supplier")) {
        productLineColKey = key;
      }
      if (lower === "amount" || lower.includes("target") || lower.includes("contract value")) {
        amountColKey = key;
      }

      const isCurrency =
        lower.includes("amount") ||
        lower.includes("target") ||
        lower.includes("achieved") ||
        lower.includes("value") ||
        lower.includes("payment");

      const isPercentage = lower.includes("margin") || lower.includes("commission %") || lower.includes("attainment");
      const isDate = lower.includes("date");
      const isCenter = lower.includes("ref") || lower.includes("status") || lower.includes("number") || isDate;

      return {
        header: h,
        key,
        width: Math.max(16, h.length + 6),
        alignment: "center",
        isCurrency,
        currencySymbol: isCurrency ? currency : undefined,
        isPercentage,
        isDate,
      };
    });

    // Map row arrays to objects
    const rowObjects = rows.map((rowArr) => {
      const obj: Record<string, any> = {};
      headers.forEach((_, colIdx) => {
        let val = rowArr[colIdx];
        // Clean numeric currency strings if present (e.g. "$1,200.00" -> 1200)
        if (typeof val === "string" && /^[€$]?\s*[\d,]+(\.\d+)?\s*(EGP)?$/.test(val.trim())) {
          const num = parseFloat(val.replace(/[€$,\s]|EGP/gi, ""));
          if (!isNaN(num)) val = num;
        }
        obj[`col_${colIdx}`] = val;
      });
      return obj;
    });

    const coverMetadata: ReportCoverMetadata = {
      title: `${title} Report`,
      organization: "TechnoWave - Klop Sales System",
      subtitle: `Official export of ${title} (${currency})`,
      author: "Klop CRM Executive Portal",
      address: "Government District, New Administrative Capital, Cairo, Egypt",
      date: new Date().toISOString().slice(0, 10),
      notes: `Exported dataset: ${fileName} • Total Records: ${rows.length}`,
    };

    const part: ReportPart = {
      id: fileName,
      title: `${title} (${currency})`,
      category: "invoices",
      currency,
      amountKey: amountColKey,
      productLineDividerKey: productLineColKey,
      columns,
      rows: rowObjects,
    };

    const blob = await buildExecutiveReport(coverMetadata, [part]);
    const cleanFileName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
    downloadBlob(blob, cleanFileName);
  } catch (err) {
    console.warn("Executive Excel export encountered an issue, falling back to basic download:", err);
    // Safe Fallback
    const tableRows = [
      `<tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>`,
      ...rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`),
    ].join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif}table{border-collapse:collapse}th,td{border:1px solid #b9c4d2;padding:6px 8px;text-align:left}th{background:#14213d;color:#fff}</style></head><body><h2>${escapeHtml(title)}</h2><table>${tableRows}</table></body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
    downloadBlob(blob, fileName.endsWith(".xls") ? fileName : `${fileName}.xls`);
  }
}
