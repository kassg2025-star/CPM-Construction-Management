/**
 * Test BOQ import parsing — run: npx tsx scripts/test-boq-import.ts [path/to/file.xlsx]
 */
import * as fs from "fs";
import * as path from "path";
import * as XLSX from "xlsx";
import {
  parseExcelBuffer,
  sheetToJson,
  parseBOQRow,
  validateBOQRow,
  type ParsedBOQRow,
} from "../src/lib/excel";

function createSampleWorkbook(): string {
  const rows: (string | number | null)[][] = [
    ["It. No", "Description", "Unit", "Quantity", "Rate", "Amount", "Executed", "Progress"],
    [1, "SUB-STRUCTURE", null, null, null, null, null, null],
    [2, "EXCAVATION & EARTH WORKS", null, null, null, null, null, null],
    [3, "BULK EXCAVATION IN ORDINARY", null, null, null, null, null, null],
    [4, "Excavation in ordinary soil", "m³", 12500, 8.5, 106250, 9800, 78.4],
    [5, "Excavation in rock", "m³", 3200, 45, 144000, 2100, 65.6],
    [6, "Backfill with selected material", "m³", 8900, 12, 106800, 7200, 80.9],
    [9, "Fill", null, null, null, null, null, null],
    [11, "Cart Away", null, null, null, null, null, null],
    [13, "Massonry", null, null, null, null, null, null],
    [17, "CONCRETE WORK", null, null, null, null, null, null],
    [19, "Reinforced concrete in", null, null, null, null, null, null],
    [20, "Reinforced concrete in C-40", "m³", 4500, 320, 1440000, 3800, 84.4],
  ];

  let nextNo = 21;
  while (rows.length < 65) {
    const mod = rows.length % 5;
    if (mod === 0) {
      rows.push([nextNo++, `SECTION HEADING ${nextNo}`, null, null, null, null, null, null]);
    } else if (mod === 1) {
      rows.push([nextNo++, `Group heading ${nextNo}`, null, null, null, null, null, null]);
    } else {
      rows.push([
        nextNo,
        `Billable item ${nextNo}`,
        "m³",
        100 + mod * 10,
        50 + mod,
        null,
        50 + mod * 5,
        null,
      ]);
      nextNo++;
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "BOQ");
  const filePath = path.join(__dirname, "sample-boq-64.xlsx");
  XLSX.writeFile(wb, filePath);
  return filePath;
}

function runImportTest(filePath: string) {
  const buffer = fs.readFileSync(filePath);
  const wb = parseExcelBuffer(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  );
  const sheetName = wb.SheetNames[0];
  const rows = sheetToJson<Record<string, unknown>>(wb, sheetName);

  const parsed: ParsedBOQRow[] = [];
  const errors: { row: number; errors: string[] }[] = [];
  let skipped = 0;

  rows.forEach((row, idx) => {
    const item = parseBOQRow(row, idx);
    if (!item) {
      skipped++;
      return;
    }
    const rowErrors = validateBOQRow(row);
    if (rowErrors.length) {
      errors.push({ row: idx + 2, errors: rowErrors });
      return;
    }
    parsed.push(item);
  });

  const sections = parsed.filter((r) => r.rowType === "SECTION").length;
  const groups = parsed.filter((r) => r.rowType === "GROUP").length;
  const items = parsed.filter((r) => r.rowType === "ITEM").length;

  console.log(`File: ${filePath}`);
  console.log(`Excel rows: ${rows.length}`);
  console.log(`Parsed records: ${parsed.length}`);
  console.log(`Skipped (empty description): ${skipped}`);
  console.log(`Errors: ${errors.length}`);
  console.log(`SECTION: ${sections}, GROUP: ${groups}, ITEM: ${items}`);

  if (errors.length) {
    console.log("\nValidation errors:");
    errors.forEach((e) => console.log(`  Row ${e.row}: ${e.errors.join(", ")}`));
  }

  const item4 = parsed.find((r) => r.boqNo === "4");
  if (item4) {
    console.log(
      `\nItem 4 check: qty=${item4.originalQty}, rate=${item4.rate}, executed=${item4.executedQty}, progress=${item4.progress}`
    );
  }

  const headerRows = parsed.filter((r) => r.rowType !== "ITEM");
  console.log(`\nHeader rows preserved: ${headerRows.length}`);
  console.log(`First 5 item numbers: ${parsed.slice(0, 5).map((r) => r.boqNo).join(", ")}`);
  console.log(`Last 5 item numbers: ${parsed.slice(-5).map((r) => r.boqNo).join(", ")}`);

  const ok = parsed.length === 64 && errors.length === 0;
  console.log(ok ? "\n✅ PASS: 64 records with no errors" : `\n❌ FAIL: got ${parsed.length} records, ${errors.length} errors`);
  return ok;
}

const argPath = process.argv[2];
let filePath = argPath;

if (!filePath || !fs.existsSync(filePath)) {
  console.log("No file provided or file not found — creating sample 64-row workbook...");
  filePath = createSampleWorkbook();
}

const passed = runImportTest(filePath);
process.exit(passed ? 0 : 1);
