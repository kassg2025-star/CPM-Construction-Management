import * as XLSX from "xlsx";

export interface ExcelColumn {
  key: string;
  header: string;
  width?: number;
}

export function parseExcelBuffer(buffer: ArrayBuffer): XLSX.WorkBook {
  return XLSX.read(buffer, { type: "array", cellDates: true });
}

export function getSheetNames(wb: XLSX.WorkBook): string[] {
  return wb.SheetNames;
}

export function sheetToJson<T>(
  wb: XLSX.WorkBook,
  sheetName: string,
  headerRow = 1
): T[] {
  const ws = wb.Sheets[sheetName];
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<T>(ws, {
    range: headerRow - 1,
    defval: null,
  });
}

/** Scan sheet rows to find the BOQ column header row (handles title rows above headers). */
export function detectBOQHeaderRow(
  wb: XLSX.WorkBook,
  sheetName: string,
  maxScan = 25
): number {
  const ws = wb.Sheets[sheetName];
  if (!ws) return 1;

  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
    header: 1,
    defval: null,
  }) as (string | number | null)[][];

  for (let i = 0; i < Math.min(matrix.length, maxScan); i++) {
    const cells = (matrix[i] || []).map((cell) => String(cell ?? "").trim().toLowerCase());
    const hasDescription = cells.some(
      (cell) => cell.includes("description") || cell === "desc" || cell.includes("particulars")
    );
    const hasItemNo = cells.some(
      (cell) =>
        /^(it\.?\s*no\.?|item\s*no\.?|boq\s*no\.?|s\.?\s*no\.?|#)$/.test(cell) ||
        cell.includes("it. no") ||
        cell.includes("item no")
    );
    const hasUnit = cells.some((cell) => cell === "unit" || cell === "uom" || cell.includes("unit of"));

    if (hasDescription && (hasItemNo || hasUnit)) {
      return i + 1;
    }
  }

  return 1;
}

/** Trim Excel column keys so minor header spacing differences still match. */
export function normalizeExcelRow(row: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    normalized[String(key).trim()] = value;
  }
  return normalized;
}

export function parseBOQSheet(wb: XLSX.WorkBook, sheetName?: string) {
  const name = sheetName ?? wb.SheetNames[0];
  const headerRow = detectBOQHeaderRow(wb, name);
  const rows = sheetToJson<Record<string, unknown>>(wb, name, headerRow).map(normalizeExcelRow);
  return { sheetName: name, headerRow, rows };
}

export function generateExcel(
  data: Record<string, unknown>[],
  columns: ExcelColumn[],
  sheetName = "Sheet1"
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const headers = columns.map((c) => c.header);
  const rows = data.map((row) => columns.map((c) => row[c.key] ?? ""));
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

  // Set column widths
  ws["!cols"] = columns.map((c) => ({ wch: c.width || 18 }));

  // Style header row
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  for (let C = range.s.c; C <= range.e.c; C++) {
    const addr = XLSX.utils.encode_cell({ r: 0, c: C });
    if (!ws[addr]) continue;
    ws[addr].s = {
      font: { bold: true, color: { rgb: "FFFFFF" } },
      fill: { fgColor: { rgb: "1E3A5F" } },
      alignment: { horizontal: "center" },
    };
  }

  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export function generateBOQExcel(boqItems: {
  boqNo: string;
  description: string;
  rowType?: string;
  unit: string;
  originalQty: number;
  revisedQty?: number | null;
  rate: number;
  originalAmount: number;
  revisedAmount?: number | null;
  executedQty: number;
  progress: number;
}[]): Uint8Array {
  const columns: ExcelColumn[] = [
    { key: "boqNo", header: "It. No", width: 12 },
    { key: "description", header: "Description", width: 40 },
    { key: "unit", header: "Unit", width: 8 },
    { key: "originalQty", header: "Quantity", width: 14 },
    { key: "rate", header: "Rate", width: 14 },
    { key: "originalAmount", header: "Amount", width: 18 },
    { key: "executedQty", header: "Executed", width: 14 },
    { key: "progress", header: "Progress", width: 12 },
  ];
  return generateExcel(
    boqItems.map((i) => ({ ...i })) as Record<string, unknown>[],
    columns,
    "BOQ"
  );
}

export type BOQRowType = "SECTION" | "GROUP" | "ITEM";

export interface ParsedBOQRow {
  boqNo: string;
  description: string;
  unit: string;
  originalQty: number;
  rate: number;
  originalAmount: number;
  executedQty: number;
  progress: number;
  rowType: BOQRowType;
  sortOrder: number;
}

const BOQ_NO_KEYS = [
  "It. No",
  "It No",
  "It. No.",
  "It.No",
  "It.No.",
  "Item No",
  "Item No.",
  "S. No",
  "S.No",
  "S. No.",
  "BOQ No.",
  "BOQ No",
  "boqNo",
  "#",
];

const DESCRIPTION_KEYS = ["Description", "description", "Desc", "Particulars", "particulars"];
const UNIT_KEYS = ["Unit", "unit", "UOM"];
const QTY_KEYS = ["Qty", "Quantity", "qty", "Contract Quantity", "Original Qty", "Orig. Qty"];
const RATE_KEYS = ["Rate", "rate", "Unit Rate"];
const AMOUNT_KEYS = ["Amount", "Original Amount", "originalAmount"];
const EXECUTED_KEYS = ["Executed", "Executed Qty", "executedQty"];
const PROGRESS_KEYS = ["Progress", "Progress %", "progress"];

function getCell(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      return value;
    }
  }

  // Fuzzy fallback for headers like "It.  No" or "Contract  Quantity"
  const normalizedEntries = Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v] as const);
  for (const key of keys) {
    const target = key.trim().toLowerCase();
    const match = normalizedEntries.find(([k]) => k === target || k.replace(/\s+/g, " ") === target);
    if (match) {
      const value = match[1];
      if (value !== null && value !== undefined && String(value).trim() !== "") {
        return value;
      }
    }
  }

  return null;
}

function parseOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parseNumber(value: unknown, defaultValue = 0): number {
  const parsed = parseOptionalNumber(value);
  return parsed === null ? defaultValue : parsed;
}

export function hasBOQDescription(row: Record<string, unknown>): boolean {
  const desc = getCell(row, ...DESCRIPTION_KEYS);
  return desc !== null && String(desc).trim() !== "";
}

export function classifyBOQRowType(description: string, unit: string): BOQRowType {
  if (unit.trim()) return "ITEM";

  const letters = description.replace(/[^a-zA-Z]/g, "");
  if (letters.length === 0) return "GROUP";

  const upperRatio = description.replace(/[^A-Z]/g, "").length / letters.length;
  if (upperRatio >= 0.65) return "SECTION";

  return "GROUP";
}

export function parseBOQRow(
  row: Record<string, unknown>,
  sortOrder: number
): ParsedBOQRow | null {
  const descRaw = getCell(row, ...DESCRIPTION_KEYS);
  if (descRaw === null) return null;

  const description = String(descRaw).trim();
  if (!description) return null;

  const boqNoRaw = getCell(row, ...BOQ_NO_KEYS);
  const boqNo = boqNoRaw !== null ? String(boqNoRaw).trim() : String(sortOrder + 1);

  const unitRaw = getCell(row, ...UNIT_KEYS);
  const unit = unitRaw !== null ? String(unitRaw).trim() : "";
  const rowType = classifyBOQRowType(description, unit);

  const originalQty = parseNumber(getCell(row, ...QTY_KEYS));
  const rate = parseNumber(getCell(row, ...RATE_KEYS));

  const amountRaw = parseOptionalNumber(getCell(row, ...AMOUNT_KEYS));
  const originalAmount = amountRaw !== null ? amountRaw : originalQty * rate;

  const executedQty = parseNumber(getCell(row, ...EXECUTED_KEYS));

  const progressRaw = parseOptionalNumber(getCell(row, ...PROGRESS_KEYS));
  let progress = 0;
  if (progressRaw !== null) {
    progress = progressRaw > 0 && progressRaw <= 1 ? progressRaw * 100 : progressRaw;
  } else if (originalQty > 0) {
    progress = (executedQty / originalQty) * 100;
  }

  return {
    boqNo,
    description,
    unit,
    originalQty,
    rate,
    originalAmount,
    executedQty,
    progress,
    rowType,
    sortOrder,
  };
}

export function validateBOQRow(row: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (!hasBOQDescription(row)) {
    errors.push("Missing description");
    return errors;
  }

  const qtyVal = getCell(row, ...QTY_KEYS);
  if (qtyVal !== null) {
    const qty = Number(qtyVal);
    if (!Number.isFinite(qty) || qty < 0) errors.push("Invalid quantity");
  }

  const rateVal = getCell(row, ...RATE_KEYS);
  if (rateVal !== null) {
    const rate = Number(rateVal);
    if (!Number.isFinite(rate) || rate < 0) errors.push("Invalid rate");
  }

  const executedVal = getCell(row, ...EXECUTED_KEYS);
  if (executedVal !== null) {
    const executed = Number(executedVal);
    if (!Number.isFinite(executed) || executed < 0) errors.push("Invalid executed quantity");
  }

  const progressVal = getCell(row, ...PROGRESS_KEYS);
  if (progressVal !== null) {
    const progress = Number(progressVal);
    if (!Number.isFinite(progress) || progress < 0) errors.push("Invalid progress");
  }

  const amountVal = getCell(row, ...AMOUNT_KEYS);
  if (amountVal !== null) {
    const amount = Number(amountVal);
    if (!Number.isFinite(amount) || amount < 0) errors.push("Invalid amount");
  }

  return errors;
}

// ─── Schedule import / export ────────────────────────────────────────────────

export interface ParsedScheduleRow {
  activityCode: string;
  name: string;
  startDate: string;
  finishDate: string;
  duration: number;
  plannedProgress: number;
  actualProgress: number;
  weight: number;
  isMilestone: boolean;
  isCritical: boolean;
  isHeader: boolean;
  status: string;
  sortOrder: number;
}

const ACTIVITY_CODE_KEYS = ["Activity Code", "Code", "activityCode", "ID", "Activity ID", "WBS", "WBS Code"];
const ACTIVITY_NAME_KEYS = ["Activity Name", "Name", "Activity", "Task", "Task Name"];
const START_DATE_KEYS = ["Start Date", "Start", "startDate", "Start Date/Time"];
const FINISH_DATE_KEYS = ["Finish Date", "Finish", "finishDate", "End Date", "End"];
const DURATION_KEYS = ["Duration", "duration", "Duration (days)", "Days"];
const PLANNED_PROGRESS_KEYS = ["Planned %", "Planned Progress", "Planned", "plannedProgress"];
const ACTUAL_PROGRESS_KEYS = ["Actual %", "Actual Progress", "Actual", "actualProgress", "Progress %"];
const WEIGHT_KEYS = ["Weight", "weight"];
const MILESTONE_KEYS = ["Milestone", "isMilestone"];
const CRITICAL_KEYS = ["Critical", "Critical Path", "isCritical"];
const STATUS_KEYS = ["Status", "status"];

const SCHEDULE_STATUSES = new Set(["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "DELAYED"]);

export function detectScheduleHeaderRow(
  wb: XLSX.WorkBook,
  sheetName: string,
  maxScan = 25
): number {
  const ws = wb.Sheets[sheetName];
  if (!ws) return 1;

  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
    header: 1,
    defval: null,
  }) as (string | number | null)[][];

  for (let i = 0; i < Math.min(matrix.length, maxScan); i++) {
    const cells = (matrix[i] || []).map((cell) => String(cell ?? "").trim().toLowerCase());
    const hasCode = cells.some(
      (cell) =>
        cell.includes("activity code") ||
        cell === "code" ||
        cell.includes("task id") ||
        cell === "id"
    );
    const hasName = cells.some(
      (cell) =>
        cell.includes("activity name") ||
        cell === "name" ||
        cell === "activity" ||
        cell.includes("task name")
    );
    const hasStart = cells.some((cell) => cell.includes("start"));

    if ((hasCode || hasName) && hasStart) {
      return i + 1;
    }
  }

  return 1;
}

export function parseScheduleSheet(wb: XLSX.WorkBook, sheetName?: string) {
  const name = sheetName ?? wb.SheetNames[0];
  const headerRow = detectScheduleHeaderRow(wb, name);
  const rows = sheetToJson<Record<string, unknown>>(wb, name, headerRow).map(normalizeExcelRow);
  return { sheetName: name, headerRow, rows };
}

function parseExcelDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().split("T")[0];
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  if (value !== null && value !== undefined && String(value).trim() !== "") {
    const d = new Date(String(value).trim());
    if (!Number.isNaN(d.getTime())) return d.toISOString().split("T")[0];
  }
  return null;
}

function parseBoolCell(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined || String(value).trim() === "") return false;
  const s = String(value).trim().toLowerCase();
  return ["yes", "y", "true", "1", "x"].includes(s);
}

function parseProgressPercent(value: unknown): number {
  const n = parseOptionalNumber(value);
  if (n === null) return 0;
  if (n > 0 && n <= 1) return n * 100;
  return Math.min(100, Math.max(0, n));
}

function normalizeScheduleStatus(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "NOT_STARTED";
  }
  const raw = String(value).trim().toUpperCase().replace(/\s+/g, "_");
  if (SCHEDULE_STATUSES.has(raw)) return raw;
  if (raw.includes("COMPLETE")) return "COMPLETED";
  if (raw.includes("PROGRESS")) return "IN_PROGRESS";
  if (raw.includes("HOLD")) return "ON_HOLD";
  if (raw.includes("DELAY")) return "DELAYED";
  return "NOT_STARTED";
}

function diffDays(start: string, finish: string): number {
  const s = new Date(start);
  const e = new Date(finish);
  const days = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
}

function isWbsSectionCode(code: string): boolean {
  return /^WBS[-\s.]?\d+/i.test(code.trim());
}

export function classifyScheduleHeader(
  activityCode: string,
  startDate: string | null,
  finishDate: string | null,
  durationRaw: number | null
): boolean {
  if (!startDate || !finishDate) return true;
  if (durationRaw !== null && durationRaw <= 0 && isWbsSectionCode(activityCode)) return true;
  return false;
}

export function parseScheduleRow(
  row: Record<string, unknown>,
  sortOrder: number,
  options?: { defaultDate?: string }
): ParsedScheduleRow | null {
  const nameRaw = getCell(row, ...ACTIVITY_NAME_KEYS);
  const codeRaw = getCell(row, ...ACTIVITY_CODE_KEYS);
  if (nameRaw === null && codeRaw === null) return null;

  const name = nameRaw !== null ? String(nameRaw).trim() : "";
  const activityCode = codeRaw !== null ? String(codeRaw).trim() : "";
  if (!name && !activityCode) return null;

  const resolvedCode = activityCode || `ACT-${sortOrder + 1}`;
  const resolvedName = name || activityCode;

  const startDate = parseExcelDate(getCell(row, ...START_DATE_KEYS));
  const finishDate = parseExcelDate(getCell(row, ...FINISH_DATE_KEYS));
  const durationRaw = parseOptionalNumber(getCell(row, ...DURATION_KEYS));
  const isHeader = classifyScheduleHeader(resolvedCode, startDate, finishDate, durationRaw);

  const fallbackDate = options?.defaultDate ?? new Date().toISOString().split("T")[0];
  const effectiveStart = startDate ?? fallbackDate;
  const effectiveFinish = finishDate ?? effectiveStart;

  let duration = 0;
  if (!isHeader) {
    duration =
      durationRaw !== null && durationRaw > 0
        ? Math.round(durationRaw)
        : diffDays(effectiveStart, effectiveFinish);
  }

  const actualProgress = parseProgressPercent(getCell(row, ...ACTUAL_PROGRESS_KEYS));
  let status = normalizeScheduleStatus(getCell(row, ...STATUS_KEYS));
  if (!isHeader && status === "NOT_STARTED" && actualProgress > 0) {
    status = actualProgress >= 100 ? "COMPLETED" : "IN_PROGRESS";
  }

  return {
    activityCode: resolvedCode,
    name: resolvedName,
    startDate: effectiveStart,
    finishDate: effectiveFinish,
    duration,
    plannedProgress: isHeader ? 0 : parseProgressPercent(getCell(row, ...PLANNED_PROGRESS_KEYS)),
    actualProgress: isHeader ? 0 : actualProgress,
    weight: isHeader ? 0 : Math.max(0, parseNumber(getCell(row, ...WEIGHT_KEYS), 1)),
    isMilestone: isHeader ? false : parseBoolCell(getCell(row, ...MILESTONE_KEYS)),
    isCritical: isHeader ? false : parseBoolCell(getCell(row, ...CRITICAL_KEYS)),
    isHeader,
    status: isHeader ? "NOT_STARTED" : status,
    sortOrder,
  };
}

export function validateScheduleRow(row: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const nameRaw = getCell(row, ...ACTIVITY_NAME_KEYS);
  const codeRaw = getCell(row, ...ACTIVITY_CODE_KEYS);
  if (nameRaw === null && codeRaw === null) {
    errors.push("Missing activity code and name");
    return errors;
  }

  const activityCode = codeRaw !== null ? String(codeRaw).trim() : "";
  const startDate = parseExcelDate(getCell(row, ...START_DATE_KEYS));
  const finishDate = parseExcelDate(getCell(row, ...FINISH_DATE_KEYS));
  const durationRaw = parseOptionalNumber(getCell(row, ...DURATION_KEYS));
  const isHeader = classifyScheduleHeader(activityCode, startDate, finishDate, durationRaw);

  if (!isHeader) {
    if (!startDate) errors.push("Invalid or missing start date");
    if (!finishDate) errors.push("Invalid or missing finish date");
    if (startDate && finishDate && new Date(finishDate) < new Date(startDate)) {
      errors.push("Finish date is before start date");
    }

    const durationVal = getCell(row, ...DURATION_KEYS);
    if (durationVal !== null) {
      const duration = Number(durationVal);
      if (!Number.isFinite(duration) || duration <= 0) errors.push("Invalid duration");
    }
  }

  if (!isHeader) {
    for (const [label, keys] of [
      ["Planned progress", PLANNED_PROGRESS_KEYS],
      ["Actual progress", ACTUAL_PROGRESS_KEYS],
      ["Weight", WEIGHT_KEYS],
    ] as const) {
      const val = getCell(row, ...keys);
      if (val !== null) {
        const n = Number(val);
        if (!Number.isFinite(n) || n < 0) errors.push(`Invalid ${label.toLowerCase()}`);
      }
    }
  }

  return errors;
}

const SCHEDULE_EXPORT_COLUMNS: ExcelColumn[] = [
  { key: "activityCode", header: "Activity Code", width: 14 },
  { key: "name", header: "Activity Name", width: 36 },
  { key: "startDate", header: "Start Date", width: 14 },
  { key: "finishDate", header: "Finish Date", width: 14 },
  { key: "duration", header: "Duration", width: 10 },
  { key: "plannedProgress", header: "Planned %", width: 12 },
  { key: "actualProgress", header: "Actual %", width: 12 },
  { key: "status", header: "Status", width: 14 },
  { key: "weight", header: "Weight", width: 10 },
  { key: "isMilestone", header: "Milestone", width: 10 },
  { key: "isCritical", header: "Critical", width: 10 },
];

function formatScheduleExportRow(activity: {
  activityCode: string;
  name: string;
  startDate: Date | string;
  finishDate: Date | string;
  duration: number;
  plannedProgress: number;
  actualProgress: number;
  status: string;
  weight: number;
  isMilestone: boolean;
  isCritical: boolean;
}) {
  const start =
    activity.startDate instanceof Date
      ? activity.startDate.toISOString().split("T")[0]
      : String(activity.startDate).split("T")[0];
  const finish =
    activity.finishDate instanceof Date
      ? activity.finishDate.toISOString().split("T")[0]
      : String(activity.finishDate).split("T")[0];

  return {
    activityCode: activity.activityCode,
    name: activity.name,
    startDate: start,
    finishDate: finish,
    duration: activity.duration,
    plannedProgress: activity.plannedProgress,
    actualProgress: activity.actualProgress,
    status: activity.status,
    weight: activity.weight,
    isMilestone: activity.isMilestone ? "Yes" : "No",
    isCritical: activity.isCritical ? "Yes" : "No",
  };
}

export function generateScheduleExcel(activities: {
  activityCode: string;
  name: string;
  startDate: Date | string;
  finishDate: Date | string;
  duration: number;
  plannedProgress: number;
  actualProgress: number;
  status: string;
  weight: number;
  isMilestone: boolean;
  isCritical: boolean;
}[]): Uint8Array {
  const rows = activities.map((a) => formatScheduleExportRow(a)) as Record<string, unknown>[];
  return generateExcel(rows, SCHEDULE_EXPORT_COLUMNS, "Schedule");
}

function escapeCsvValue(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function generateScheduleCSV(activities: {
  activityCode: string;
  name: string;
  startDate: Date | string;
  finishDate: Date | string;
  duration: number;
  plannedProgress: number;
  actualProgress: number;
  status: string;
  weight: number;
  isMilestone: boolean;
  isCritical: boolean;
}[]): string {
  const rows = activities.map((a) => formatScheduleExportRow(a));
  const header = SCHEDULE_EXPORT_COLUMNS.map((c) => escapeCsvValue(c.header)).join(",");
  const body = rows.map((row) =>
    SCHEDULE_EXPORT_COLUMNS.map((c) => escapeCsvValue(row[c.key as keyof typeof row])).join(",")
  );
  return [header, ...body].join("\r\n");
}
