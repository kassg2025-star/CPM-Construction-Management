/**
 * Quick test for BOQ header auto-detection — run: npx tsx scripts/test-boq-header-detect.ts
 */
import * as XLSX from "xlsx";
import { parseExcelBuffer, parseBOQSheet } from "../src/lib/excel";

const rows = [
  ["Project BOQ Schedule"],
  ["Skyline Tower"],
  [],
  ["It. No", "Description", "Unit", "Quantity", "Rate", "Amount", "Executed", "Progress"],
  [1, "SUB-STRUCTURE", null, null, null, null, null, null],
  [4, "Excavation in ordinary soil", "m³", 12500, 8.5, 106250, 9800, 78.4],
];

const ws = XLSX.utils.aoa_to_sheet(rows);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "BOQ");
const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

const parsed = parseBOQSheet(parseExcelBuffer(buffer));

console.log("Header row:", parsed.headerRow);
console.log("Data rows:", parsed.rows.length);
console.log("First row keys:", Object.keys(parsed.rows[0] || {}));

const ok = parsed.headerRow === 4 && parsed.rows.length === 2;
console.log(ok ? "✅ Header detection PASS" : "❌ Header detection FAIL");
process.exit(ok ? 0 : 1);
