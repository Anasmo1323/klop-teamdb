import ExcelJS from "exceljs";
import JSZip from "jszip";
import { REPORT_BANNER_BASE64 } from "./report-logos";

export interface ReportPartColumn {
  header: string;
  key: string;
  width?: number;
  alignment?: "left" | "center" | "right";
  isCurrency?: boolean;
  currencySymbol?: "EUR" | "USD" | "EGP";
  isPercentage?: boolean;
  isDate?: boolean;
}

export interface ReportPart {
  id: string;
  title: string;
  category: "pipeline" | "orders" | "invoices" | "targets" | "upa" | "team";
  currency?: "EUR" | "USD" | "EGP";
  columns: ReportPartColumn[];
  rows: Array<Record<string, any>>;
  productLineDividerKey?: string;
  amountKey?: string;
}

export interface ReportCoverMetadata {
  title: string;
  organization: string;
  subtitle: string;
  author: string;
  address?: string;
  date?: string;
  notes?: string;
}

// Official template styling constants (matching report_template.xlsx - Ski Company Theme)
const FONTS = {
  TITLE_FONT: "Franklin Gothic Medium",
  BODY_FONT: "Franklin Gothic Book",
};

const COLORS = {
  WARM_STONE_COVER: "F5F3EF",  // Accent fill for Cover & Section dividers
  TAUPE_HEADER: "CEC3B2",      // Warm taupe for Table headers / TOC
  SOFT_BG: "F5F2EE",            // Light neutral for TOC items & alt rows
  DARK_SLATE_HEADER: "44546A",  // Deep executive slate for data table header
  DARK_SLATE_TEXT: "FFFFFF",
  ZEBRA_ROW: "FAF8F5",
  TEXT_MAIN: "000000",
  BORDER_COLOR: "CEC3B2",
  BORDER_DARK: "CEC3B2",
  DIVIDER_LINE_BG: "D9CEBF",
};

/**
 * Helper to add header banner (tw&brands.png) to worksheet across Rows 1 & 2
 * Matching Book1.xlsx layout:
 * - Rows 1 & 2 are merged (A1:{LastCol}2)
 * - Row 1 height: 55.05
 * - Row 2 height: 55.05
 * - Background fill for Rows 1 & 2: #CEC3B2
 * - tw&brands.png is an In-Cell Image (RichData/Cell Image) in cell A1, centered horizontally and vertically
 */
function addHeaderBanner(_workbook: ExcelJS.Workbook, worksheet: ExcelJS.Worksheet, maxCols: number = 4) {
  try {
    worksheet.getRow(1).height = 55.05;
    worksheet.getRow(2).height = 55.05;

    // Fill rows 1 and 2 with #CEC3B2 across all active columns
    for (let r = 1; r <= 2; r++) {
      const row = worksheet.getRow(r);
      for (let c = 1; c <= maxCols; c++) {
        row.getCell(c).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` },
        };
      }
    }

    // Merge rows 1 and 2 across all columns: A1:{lastCol}2
    const lastColLetter = getColumnLetter(maxCols);
    worksheet.mergeCells(`A1:${lastColLetter}2`);

    // In-cell placeholder value for the cell image
    const a1 = worksheet.getCell("A1");
    a1.value = "#VALUE!";
    a1.alignment = { horizontal: "center", vertical: "middle" };
  } catch (e) {
    console.warn("Failed to setup header banner in sheet:", e);
  }
}

/**
 * Apply landscape print setup to any worksheet
 */
function applyPageSetup(worksheet: ExcelJS.Worksheet, fitToWidth: number = 1, fitToHeight: number = 0) {
  worksheet.pageSetup = {
    orientation: "landscape",
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: fitToWidth,
    fitToHeight: fitToHeight,
    margins: {
      left: 0.4,
      right: 0.4,
      top: 0.5,
      bottom: 0.5,
      header: 0.3,
      footer: 0.3,
    },
    showGridLines: true,
  };
}

/**
 * Creates the Cover Worksheet matching report_template.xlsx
 */
function createCoverSheet(workbook: ExcelJS.Workbook, metadata: ReportCoverMetadata) {
  const ws = workbook.addWorksheet("cover", { views: [{ showGridLines: false }] });
  applyPageSetup(ws, 1, 1);
  ws.pageSetup.showGridLines = false;
  // Strict print area bounding only around actual content
  ws.pageSetup.printArea = "A1:D14";

  ws.columns = [
    { width: 30 },
    { width: 32 },
    { width: 30 },
    { width: 26 },
  ];

  // Rows 1 & 2: Header Banner (tw&brands.png) on #CEC3B2 fill
  addHeaderBanner(workbook, ws, 4);

  // Row 3: Page Title (height: 40.8, font: 28pt bold, fill: #CEC3B2, borders: thin top, medium bottom)
  ws.getRow(3).height = 40.8;
  ws.mergeCells("A3:D3");
  const titleCell = ws.getCell("A3");
  titleCell.value = metadata.title || "Report Title";
  titleCell.font = {
    name: FONTS.TITLE_FONT,
    size: 28,
    bold: true,
    color: { argb: "FF000000" },
  };
  titleCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` },
  };
  titleCell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "medium", color: { argb: "FF000000" } },
  };

  // Rows 4 to 14: Main Content Box (fill: #F5F3EF, font: 20pt bold, borders: #CEC3B2)
  for (let r = 4; r <= 14; r++) {
    ws.getRow(r).height = r <= 6 ? 37.95 : 28.05;
  }
  ws.mergeCells("A4:D14");
  const contentCell = ws.getCell("A4");

  const lines = [
    "",
    metadata.organization || "",
    "",
    metadata.subtitle || "",
    "",
    metadata.address ? `Address: ${metadata.address}` : "",
    metadata.author ? `Prepared by: ${metadata.author}` : "",
    metadata.date ? `Date: ${metadata.date}` : `Generated: ${new Date().toLocaleDateString()}`,
    metadata.notes ? `\n${metadata.notes}` : "",
  ].filter(Boolean).join("\n");

  contentCell.value = lines;
  contentCell.font = {
    name: FONTS.BODY_FONT,
    size: 20,
    bold: true,
    color: { argb: "FF000000" },
  };
  contentCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  // Fill and outer border for A4:D14
  for (let r = 4; r <= 14; r++) {
    for (let c = 1; c <= 4; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${COLORS.WARM_STONE_COVER}` },
      };
      cell.border = {
        top: undefined,
        left: c === 1 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
        right: c === 4 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
        bottom: r === 14 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
      };
    }
  }
}

/**
 * Creates the Table of Contents Sheet matching report_template.xlsx
 * Dynamically increases row heights when row count is low to fill the page gracefully.
 */
function createTableOfContentsSheet(workbook: ExcelJS.Workbook, parts: ReportPart[]) {
  const ws = workbook.addWorksheet("Table Of Content", { views: [{ showGridLines: false }] });
  applyPageSetup(ws, 1, 1);
  ws.pageSetup.showGridLines = false;

  ws.columns = [
    { width: 14 },
    { width: 32 },
    { width: 30 },
    { width: 44 },
  ];

  // Rows 1 & 2: Header Banner (tw&brands.png) on #CEC3B2 fill
  addHeaderBanner(workbook, ws, 4);

  // Row 3: Page Title "TABLE OF CONTENTS"
  ws.getRow(3).height = 40.8;
  ws.mergeCells("A3:D3");
  const tocTitle = ws.getCell("A3");
  tocTitle.value = "TABLE OF CONTENTS";
  tocTitle.font = { name: FONTS.TITLE_FONT, size: 28, bold: true, color: { argb: "FF000000" } };
  tocTitle.alignment = { horizontal: "center", vertical: "middle" };
  tocTitle.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` },
  };
  tocTitle.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "medium", color: { argb: "FF000000" } },
  };

  // Row 4: Header "Section" | "CONTENTS"
  ws.getRow(4).height = 26;
  const secH = ws.getCell("A4");
  secH.value = "Section";
  secH.font = { name: FONTS.TITLE_FONT, size: 13, bold: true, color: { argb: "FF000000" } };
  secH.alignment = { horizontal: "center", vertical: "middle" };
  secH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` } };
  secH.border = {
    top: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    left: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    right: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
  };

  ws.mergeCells("B4:D4");
  const contH = ws.getCell("B4");
  contH.value = "CONTENTS";
  contH.font = { name: FONTS.TITLE_FONT, size: 13, bold: true, color: { argb: "FF000000" } };
  contH.alignment = { horizontal: "center", vertical: "middle" };
  contH.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` } };
  contH.border = {
    top: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    left: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
    right: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
  };

  // Dynamically calculate row height so TOC covers the printable page when items are few
  const numParts = Math.max(1, parts.length);
  const availableVerticalHeight = 270;
  const dynamicRowHeight = Math.max(24, Math.min(65, Math.floor(availableVerticalHeight / numParts)));
  const dynamicFontSize = dynamicRowHeight >= 50 ? 14 : dynamicRowHeight >= 36 ? 13 : 11;

  // Rows 5 to 4 + parts.length
  parts.forEach((part, idx) => {
    const rowNum = 5 + idx;
    ws.getRow(rowNum).height = dynamicRowHeight;

    const numCell = ws.getCell(`A${rowNum}`);
    numCell.value = idx + 1;
    numCell.font = { name: FONTS.BODY_FONT, size: dynamicFontSize, bold: true };
    numCell.alignment = { horizontal: "center", vertical: "middle" };
    numCell.border = {
      top: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      left: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      right: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
    };

    ws.mergeCells(`B${rowNum}:D${rowNum}`);
    const nameCell = ws.getCell(`B${rowNum}`);
    const countNote = part.rows.length === 1 ? "1 record" : `${part.rows.length} records`;
    nameCell.value = `Report part ${idx + 1}: ${part.title} (${countNote})`;
    nameCell.font = { name: FONTS.BODY_FONT, size: dynamicFontSize, bold: true };
    nameCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    nameCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.SOFT_BG}` } };
    nameCell.border = {
      top: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      left: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      right: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
    };
  });

  const lastTocRow = 4 + parts.length;
  // Strict print area around only the actual rows
  ws.pageSetup.printArea = `A1:D${lastTocRow}`;
}

/**
 * Creates Section Divider Sheet (e.g. "SECTION 1 - Pipeline Forecast")
 */
function createSectionDividerSheet(workbook: ExcelJS.Workbook, sectionNumber: number, part: ReportPart) {
  const ws = workbook.addWorksheet(`Sections ${sectionNumber}`, { views: [{ showGridLines: false }] });
  applyPageSetup(ws, 1, 1);
  ws.pageSetup.showGridLines = false;
  // Strict print area
  ws.pageSetup.printArea = "A1:D14";

  ws.columns = [
    { width: 30 },
    { width: 32 },
    { width: 30 },
    { width: 26 },
  ];

  // Rows 1 & 2: Header Banner (tw&brands.png) on #CEC3B2 fill
  addHeaderBanner(workbook, ws, 4);

  // Row 3: Section Title Header (height: 40.8, font: 28pt bold, fill: #CEC3B2, borders: thin top, medium bottom)
  ws.getRow(3).height = 40.8;
  ws.mergeCells("A3:D3");
  const secTitle = ws.getCell("A3");
  secTitle.value = `SECTION ${sectionNumber}`;
  secTitle.font = { name: FONTS.TITLE_FONT, size: 28, bold: true, color: { argb: "FF000000" } };
  secTitle.alignment = { horizontal: "center", vertical: "middle" };
  secTitle.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` },
  };
  secTitle.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "medium", color: { argb: "FF000000" } },
  };

  // Rows 4 to 14: Main Content / Section Name Body (fill: #F5F3EF, font: 24pt bold, borders: #CEC3B2)
  for (let r = 4; r <= 14; r++) {
    ws.getRow(r).height = r <= 6 ? 37.95 : 28.05;
  }
  ws.mergeCells("A4:D14");
  const banner = ws.getCell("A4");
  banner.value = part.title.toUpperCase();
  banner.font = { name: FONTS.BODY_FONT, size: 24, bold: true, color: { argb: "FF000000" } };
  banner.alignment = { horizontal: "center", vertical: "middle", wrapText: true };

  // Fill and outer border for A4:D14
  for (let r = 4; r <= 14; r++) {
    for (let c = 1; c <= 4; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${COLORS.WARM_STONE_COVER}` },
      };
      cell.border = {
        top: undefined,
        left: c === 1 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
        right: c === 4 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
        bottom: r === 14 ? { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } } : undefined,
      };
    }
  }
}

/**
 * Creates Data Sheet for a specific ReportPart
 * Print area is strictly locked around the actual data table.
 */
function createReportDataSheet(workbook: ExcelJS.Workbook, sectionNumber: number, part: ReportPart) {
  let sheetName = `Report Part ${sectionNumber}`;
  const ws = workbook.addWorksheet(sheetName);
  applyPageSetup(ws, 1, 0);

  const numCols = part.columns.length;

  // Set column widths dynamically based on header and content length
  ws.columns = part.columns.map((col, colIdx) => {
    let maxContentLen = col.header.length;
    part.rows.forEach((row) => {
      const val = row[col.key];
      if (val !== undefined && val !== null) {
        let strVal = String(val);
        if (col.isCurrency) {
          strVal = formatCurrencyText(Number(val) || 0, col.currencySymbol || part.currency || "USD");
        } else if (col.isPercentage) {
          const rawNum = Number(val) || 0;
          const pct = Math.round(rawNum > 1 ? rawNum : rawNum * 100);
          strVal = `${pct}%`;
        }
        if (strVal.length > maxContentLen) {
          maxContentLen = strVal.length;
        }
      }
    });
    // Ensure sufficient width, but bounded between 16 and 45 to allow wrapping
    const computedWidth = col.width ? Math.max(col.width, Math.min(45, maxContentLen + 4)) : Math.max(16, Math.min(45, maxContentLen + 4));
    return {
      width: computedWidth,
    };
  });

  // Rows 1 & 2: Header Banner (tw&brands.png) on #CEC3B2 fill across all columns
  addHeaderBanner(workbook, ws, numCols);

  // Row 3: Part Title Header (height: 40.8, font: 20pt bold, fill: #CEC3B2, borders: thin top, medium bottom)
  ws.getRow(3).height = 40.8;
  const lastColLetter = getColumnLetter(numCols);
  ws.mergeCells(`A3:${lastColLetter}3`);
  const titleCell = ws.getCell("A3");
  titleCell.value = part.title.toUpperCase();
  titleCell.font = { name: FONTS.TITLE_FONT, size: 20, bold: true, color: { argb: "FF000000" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.TAUPE_HEADER}` } };
  titleCell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "medium", color: { argb: "FF000000" } },
  };

  // Row 4: Metadata Subtitle
  ws.getRow(4).height = 20;
  ws.mergeCells(`A4:${lastColLetter}4`);
  const metaCell = ws.getCell("A4");
  let totalSum = 0;
  if (part.amountKey) {
    totalSum = part.rows.reduce((acc, r) => acc + (Number(r[part.amountKey!]) || 0), 0);
  }
  const curr = part.currency ? ` [${part.currency}]` : "";
  const sumText = part.amountKey ? ` | Total Value: ${formatCurrencyText(totalSum, part.currency)}` : "";
  metaCell.value = `Section ${sectionNumber} | Total Records: ${part.rows.length}${curr}${sumText} | Printed: ${new Date().toLocaleDateString()}`;
  metaCell.font = { name: FONTS.BODY_FONT, size: 10, italic: true, color: { argb: "FF44546A" } };
  metaCell.alignment = { horizontal: "center", vertical: "middle" };

  // Row 5: Empty spacing row
  ws.getRow(5).height = 8;

  // Row 6: Table Header Row
  const headerRowIndex = 6;
  const headerRow = ws.getRow(headerRowIndex);
  headerRow.height = 28;

  part.columns.forEach((col, colIdx) => {
    const cell = headerRow.getCell(colIdx + 1);
    cell.value = col.header;
    cell.font = { name: FONTS.TITLE_FONT, size: 12, bold: true, color: { argb: `FF${COLORS.DARK_SLATE_TEXT}` } };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${COLORS.DARK_SLATE_HEADER}` },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF2E3A49" } },
      bottom: { style: "medium", color: { argb: "FF1E2833" } },
      left: { style: "thin", color: { argb: "FF2E3A49" } },
      right: { style: "thin", color: { argb: "FF2E3A49" } },
    };
  });

  // Data rows with product line groupings & zebra striping
  let currentRow = 7;
  const rows = [...part.rows];

  let currentGroup: string | null = null;
  let groupSum = 0;
  let groupCount = 0;

  const resolveProductLine = (r: Record<string, any>) => {
    const val = part.productLineDividerKey ? r[part.productLineDividerKey] : null;
    if (val && val !== "Other") return val;
    if (r.product && r.product !== "Other") return r.product;
    if (r.supplier && r.supplier !== "Other") return r.supplier;
    return part.category === "pipeline" ? "KLS Martin" : "General";
  };

  rows.forEach((row, rIdx) => {
    const rowGroup = part.productLineDividerKey ? resolveProductLine(row) : null;

    // Check if new group starts
    if (rowGroup && rowGroup !== currentGroup) {
      currentGroup = rowGroup;
      const groupRows = rows.filter((r) => resolveProductLine(r) === rowGroup);
      groupCount = groupRows.length;
      groupSum = part.amountKey ? groupRows.reduce((acc, r) => acc + (Number(r[part.amountKey!]) || 0), 0) : 0;

      // Insert Product Line Group Divider Row
      ws.getRow(currentRow).height = 24;
      ws.mergeCells(`A${currentRow}:${lastColLetter}${currentRow}`);
      const divCell = ws.getCell(`A${currentRow}`);
      const sumNote = part.amountKey ? `  •  Subtotal: ${formatCurrencyText(groupSum, part.currency)}` : "";
      divCell.value = `▶  ${rowGroup.toUpperCase()}  (${groupCount} records${sumNote})`;
      divCell.font = { name: FONTS.TITLE_FONT, size: 11, bold: true, color: { argb: "FF000000" } };
      divCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.DIVIDER_LINE_BG}` } };
      divCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
      divCell.border = {
        top: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
        bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
        left: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
        right: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
      };
      currentRow++;
    }

    // Insert Data Row
    const dataRow = ws.getRow(currentRow);
    dataRow.height = 22;
    const isEven = rIdx % 2 === 0;

    part.columns.forEach((col, cIdx) => {
      const cell = dataRow.getCell(cIdx + 1);
      let val = row[col.key];

      // If column is productLine and value was Other or missing, use resolved group
      if (col.key === "productLine" && (!val || val === "Other")) {
        val = resolveProductLine(row);
      }

      if (col.isCurrency) {
        cell.value = Number(val) || 0;
        cell.numFmt = getCurrencyFormat(col.currencySymbol || part.currency || "USD");
        cell.alignment = {
          horizontal: col.alignment || "center",
          vertical: "middle",
          wrapText: true,
        };
      } else if (col.isPercentage) {
        // Percentage: e.g. 0.3 means 30%.
        // If raw number > 1 (e.g. 30), divide by 100 to get 0.3.
        // Excel "0%" format multiplies 0.3 by 100 and displays "30%"!
        const rawNum = Number(val) || 0;
        const pctValue = rawNum > 1 ? rawNum / 100 : rawNum;
        cell.value = pctValue;
        cell.numFmt = "0%";
        cell.alignment = {
          horizontal: col.alignment || "center",
          vertical: "middle",
          wrapText: true,
        };
      } else if (col.isDate) {
        cell.value = val ? String(val) : "—";
        cell.alignment = {
          horizontal: col.alignment || "center",
          vertical: "middle",
          wrapText: true,
        };
      } else {
        cell.value = val !== undefined && val !== null ? String(val) : "—";
        cell.alignment = {
          horizontal: col.alignment || "center",
          vertical: "middle",
          wrapText: true,
        };
      }

      cell.font = { name: FONTS.BODY_FONT, size: 11 };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? "FFFFFFFF" : `FF${COLORS.ZEBRA_ROW}` },
      };
      cell.border = {
        top: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
        bottom: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
        left: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
        right: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      };
    });

    currentRow++;
  });

  // Summary / Total Row at the bottom
  if (part.rows.length > 0) {
    const summaryRow = ws.getRow(currentRow);
    summaryRow.height = 26;

    part.columns.forEach((col, cIdx) => {
      const cell = summaryRow.getCell(cIdx + 1);
      cell.font = { name: FONTS.TITLE_FONT, size: 11, bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: `FF${COLORS.SOFT_BG}` },
      };
      cell.border = {
        top: { style: "thin", color: { argb: `FF${COLORS.BORDER_DARK}` } },
        bottom: { style: "double", color: { argb: `FF${COLORS.BORDER_DARK}` } },
        left: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
        right: { style: "thin", color: { argb: `FF${COLORS.BORDER_COLOR}` } },
      };

      if (cIdx === 0) {
        cell.value = "TOTAL";
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      } else if (col.key === part.amountKey || col.isCurrency) {
        const sum = part.rows.reduce((acc, r) => acc + (Number(r[col.key]) || 0), 0);
        cell.value = sum;
        cell.numFmt = getCurrencyFormat(col.currencySymbol || part.currency || "USD");
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      } else if (cIdx === 1) {
        cell.value = `${part.rows.length} Items`;
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      } else {
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      }
    });
  }

  // Strict print area around only the actual table rows and columns
  const lastRowIndex = part.rows.length > 0 ? currentRow : 5;
  ws.pageSetup.printArea = `A1:${lastColLetter}${lastRowIndex}`;
  ws.pageSetup.fitToWidth = 1;
  ws.pageSetup.fitToHeight = 0;
}

/**
 * Helper to convert column index to Excel column letter (A, B, ..., Z, AA, etc.)
 */
function getColumnLetter(colIndex: number): string {
  let letter = "";
  while (colIndex > 0) {
    const rem = (colIndex - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    colIndex = Math.floor((colIndex - 1) / 26);
  }
  return letter || "A";
}

/**
 * Excel format string matching report_template.xlsx formats
 */
function getCurrencyFormat(currency: "EUR" | "USD" | "EGP" = "USD"): string {
  switch (currency) {
    case "EUR":
      return '€#,##0.00;[Red]-€#,##0.00;"-"';
    case "EGP":
      return '[$EGP]\\ #,##0.00;[Red]-[$EGP]\\ #,##0.00;"-"';
    case "USD":
    default:
      return '_("$"* #,##0.00_);_("$"* (#,##0.00);_("$"* "-"??_);_(@_)';
  }
}

function formatCurrencyText(val: number, currency: "EUR" | "USD" | "EGP" = "USD"): string {
  switch (currency) {
    case "EUR":
      return `€${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    case "EGP":
      return `${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
    case "USD":
    default:
      return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

/**
 * Injects Office 365 / Excel In-Cell Image (RichData) into the generated XLSX zip archive.
 * This ensures the tw&brands.png image is physically inside cell A1 (merged A1:{lastCol}2)
 * rather than floating on top of it, exactly matching Book1.xlsx!
 */
async function injectInCellImage(buffer: ArrayBuffer): Promise<Blob> {
  try {
    const zip = await JSZip.loadAsync(buffer);

    // 1. Add image to xl/media/image1.png
    zip.file("xl/media/image1.png", REPORT_BANNER_BASE64, { base64: true });

    // 2. Add richData XML files exactly as structured in Book1.xlsx
    const richValueRelXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<richValueRels xmlns="http://schemas.microsoft.com/office/spreadsheetml/2022/richvaluerel" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><rel r:id="rId1"/></richValueRels>`;
    const rdrichvalueXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<rvData xmlns="http://schemas.microsoft.com/office/spreadsheetml/2017/richdata" count="1"><rv s="0"><v>0</v><v>5</v></rv></rvData>`;
    const rdrichvaluestructureXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<rvStructures xmlns="http://schemas.microsoft.com/office/spreadsheetml/2017/richdata" count="1"><s t="_localImage"><k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/></s></rvStructures>`;
    const rdRichValueTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<rvTypesInfo xmlns="http://schemas.microsoft.com/office/spreadsheetml/2017/richdata2" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="x" xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><global><keyFlags><key name="_Self"><flag name="ExcludeFromFile" value="1"/><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_DisplayString"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_Flags"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_Format"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_SubLabel"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_Attribution"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_Icon"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_Display"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_CanonicalPropertyNames"><flag name="ExcludeFromCalcComparison" value="1"/></key><key name="_ClassificationId"><flag name="ExcludeFromCalcComparison" value="1"/></key></keyFlags></global></rvTypesInfo>`;
    const richValueRelRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>`;
    const metadataXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<metadata xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:xlrd="http://schemas.microsoft.com/office/spreadsheetml/2017/richdata"><metadataTypes count="1"><metadataType name="XLRICHVALUE" minSupportedVersion="120000" copy="1" pasteAll="1" pasteValues="1" merge="1" splitFirst="1" rowColShift="1" clearFormats="1" clearComments="1" assign="1" coerce="1"/></metadataTypes><futureMetadata name="XLRICHVALUE" count="1"><bk><extLst><ext uri="{3e2802c4-a4d2-4d8b-9148-e3be6c30e623}"><xlrd:rvb i="0"/></ext></extLst></bk></futureMetadata><valueMetadata count="1"><bk><rc t="1" v="0"/></bk></valueMetadata></metadata>`;

    zip.file("xl/richData/richValueRel.xml", richValueRelXml);
    zip.file("xl/richData/rdrichvalue.xml", rdrichvalueXml);
    zip.file("xl/richData/rdrichvaluestructure.xml", rdrichvaluestructureXml);
    zip.file("xl/richData/rdRichValueTypes.xml", rdRichValueTypesXml);
    zip.file("xl/richData/_rels/richValueRel.xml.rels", richValueRelRelsXml);
    zip.file("xl/metadata.xml", metadataXml);

    // 3. Update [Content_Types].xml
    const contentTypesFile = zip.file("[Content_Types].xml");
    if (contentTypesFile) {
      let contentTypes = await contentTypesFile.async("string");
      const neededOverrides = [
        '<Default Extension="png" ContentType="image/png"/>',
        '<Override PartName="/xl/metadata.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheetMetadata+xml"/>',
        '<Override PartName="/xl/richData/richValueRel.xml" ContentType="application/vnd.ms-excel.richvaluerel+xml"/>',
        '<Override PartName="/xl/richData/rdrichvalue.xml" ContentType="application/vnd.ms-excel.rdrichvalue+xml"/>',
        '<Override PartName="/xl/richData/rdrichvaluestructure.xml" ContentType="application/vnd.ms-excel.rdrichvaluestructure+xml"/>',
        '<Override PartName="/xl/richData/rdRichValueTypes.xml" ContentType="application/vnd.ms-excel.rdrichvaluetypes+xml"/>',
      ];
      for (const override of neededOverrides) {
        if (!contentTypes.includes(override)) {
          contentTypes = contentTypes.replace("</Types>", `${override}</Types>`);
        }
      }
      zip.file("[Content_Types].xml", contentTypes);
    }

    // 4. Update xl/_rels/workbook.xml.rels
    const wbRelsFile = zip.file("xl/_rels/workbook.xml.rels");
    if (wbRelsFile) {
      let wbRels = await wbRelsFile.async("string");
      const idRegex = /Id="rId(\d+)"/g;
      let m: RegExpExecArray | null;
      let maxId = 1;
      while ((m = idRegex.exec(wbRels)) !== null) {
        const id = parseInt(m[1], 10);
        if (id > maxId) maxId = id;
      }

      const neededRels = [
        { type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/sheetMetadata", target: "metadata.xml" },
        { type: "http://schemas.microsoft.com/office/2022/10/relationships/richValueRel", target: "richData/richValueRel.xml" },
        { type: "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValue", target: "richData/rdrichvalue.xml" },
        { type: "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValueStructure", target: "richData/rdrichvaluestructure.xml" },
        { type: "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValueTypes", target: "richData/rdRichValueTypes.xml" },
      ];

      for (const rel of neededRels) {
        maxId++;
        const relStr = `<Relationship Id="rId${maxId}" Type="${rel.type}" Target="${rel.target}"/>`;
        wbRels = wbRels.replace("</Relationships>", `${relStr}</Relationships>`);
      }
      zip.file("xl/_rels/workbook.xml.rels", wbRels);
    }

    // 5. Update every sheet XML so cell A1 has vm="1" t="e"><v>#VALUE!</v></c>
    for (const filename of Object.keys(zip.files)) {
      if (filename.startsWith("xl/worksheets/sheet") && filename.endsWith(".xml")) {
        const sheetFile = zip.file(filename);
        if (sheetFile) {
          let sheetXml = await sheetFile.async("string");
          sheetXml = sheetXml.replace(/<c r="A1"([^>]*)>(.*?)<\/c>/s, (_match, attrs) => {
            const sAttr = attrs.match(/s="\d+"/) ? ` ${attrs.match(/s="\d+"/)[0]}` : "";
            return `<c r="A1"${sAttr} t="e" vm="1"><v>#VALUE!</v></c>`;
          });
          sheetXml = sheetXml.replace(/<c r="A1"([^>]*)\/>/, (_match, attrs) => {
            const sAttr = attrs.match(/s="\d+"/) ? ` ${attrs.match(/s="\d+"/)[0]}` : "";
            return `<c r="A1"${sAttr} t="e" vm="1"><v>#VALUE!</v></c>`;
          });
          zip.file(filename, sheetXml);
        }
      }
    }

    const outBlob = await zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    return outBlob;
  } catch (err) {
    console.error("Failed to inject in-cell image:", err);
    return new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }
}

/**
 * Master function to build the complete executive workbook
 */
export async function buildExecutiveReport(
  metadata: ReportCoverMetadata,
  parts: ReportPart[]
): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = metadata.author || "TechnoWave Klop Team";
  workbook.lastModifiedBy = metadata.author || "TechnoWave Klop Team";
  workbook.created = new Date();
  workbook.modified = new Date();

  // 1. Cover Sheet
  createCoverSheet(workbook, metadata);

  // 2. Table of Contents
  createTableOfContentsSheet(workbook, parts);

  // 3. For each part: Section Divider + Report Part Data Sheet
  parts.forEach((part, index) => {
    const secNum = index + 1;
    createSectionDividerSheet(workbook, secNum, part);
    createReportDataSheet(workbook, secNum, part);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return await injectInCellImage(buffer);
}

/**
 * Download helper for the generated report
 */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
