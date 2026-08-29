import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { parseExcelBuffer, sheetToJson } from "@/lib/excel";
import * as XLSX from "xlsx";

// ─── column key aliases ───────────────────────────────────────────────────────
const DATE_KEYS = ["date", "record date", "progress date", "period date", "report date"];
const PERIOD_KEYS = ["period", "type", "frequency", "period type"];
const PLANNED_KEYS = ["planned %", "planned%", "planned pct", "planned", "plan %", "plan pct", "planned progress", "plan"];
const ACTUAL_KEYS = ["actual %", "actual%", "actual pct", "actual", "act %", "act pct", "actual progress", "act"];
const NOTES_KEYS = ["notes", "note", "remarks", "comment", "comments", "description"];

type NormalizedRow = Record<string, unknown>;

function normalizeKeys(row: Record<string, unknown>): NormalizedRow {
  const out: NormalizedRow = {};
  for (const [k, v] of Object.entries(row)) {
    out[k.trim().toLowerCase()] = v;
  }
  return out;
}

function getCell(row: NormalizedRow, ...keys: string[]): unknown {
  for (const k of keys) {
    if (row[k] !== null && row[k] !== undefined && row[k] !== "") return row[k];
  }
  return null;
}

function parseDate(value: unknown): string | null {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString().split("T")[0];
  }
  if (typeof value === "number" && isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  if (value !== null && value !== undefined) {
    const s = String(value).trim();
    if (s) {
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    }
  }
  return null;
}

function parsePct(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const n = parseFloat(String(value));
  if (isNaN(n)) return null;
  // auto-detect 0-1 fraction vs 0-100
  if (n > 0 && n <= 1) return Math.round(n * 10000) / 100;
  return Math.min(100, Math.max(0, Math.round(n * 100) / 100));
}

function normalizePeriod(value: unknown): "DAILY" | "WEEKLY" | "MONTHLY" {
  const s = String(value ?? "").trim().toUpperCase();
  if (s.startsWith("D")) return "DAILY";
  if (s.startsWith("W")) return "WEEKLY";
  return "MONTHLY";
}

interface ParsedProgressRow {
  date: string;
  period: "DAILY" | "WEEKLY" | "MONTHLY";
  plannedPct: number;
  actualPct: number;
  notes: string;
}

function detectHeaderRow(wb: XLSX.WorkBook, sheetName: string): number {
  const ws = wb.Sheets[sheetName];
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  for (let r = range.s.r; r <= Math.min(range.s.r + 20, range.e.r); r++) {
    const rowCells: string[] = [];
    for (let c = range.s.c; c <= Math.min(range.s.c + 15, range.e.c); c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell?.v) rowCells.push(String(cell.v).trim().toLowerCase());
    }
    const hasDate = rowCells.some((c) => DATE_KEYS.includes(c));
    const hasPct = rowCells.some((c) =>
      [...PLANNED_KEYS, ...ACTUAL_KEYS].some((k) => c.includes(k.split(" ")[0]))
    );
    if (hasDate && hasPct) return r + 1; // 1-based
  }
  return 1;
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const projectId = formData.get("projectId") as string;
    const preview = formData.get("preview") === "true";

    if (!file || !projectId) return error("file and projectId are required");

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) return error("Project not found");

    const buffer = await file.arrayBuffer();
    const wb = parseExcelBuffer(buffer);
    const sheetName = wb.SheetNames[0];
    const headerRow = detectHeaderRow(wb, sheetName);
    const rawRows = sheetToJson<Record<string, unknown>>(wb, sheetName, headerRow);

    if (rawRows.length === 0) {
      return error(
        `No data rows found in sheet "${sheetName}". Expected columns: Date, Period, Planned %, Actual %`
      );
    }

    const valid: ParsedProgressRow[] = [];
    const errors: { row: number; errors: string[] }[] = [];
    let skippedEmpty = 0;

    rawRows.forEach((rawRow, idx) => {
      const row = normalizeKeys(rawRow);

      const dateRaw = getCell(row, ...DATE_KEYS);
      const plannedRaw = getCell(row, ...PLANNED_KEYS);
      const actualRaw = getCell(row, ...ACTUAL_KEYS);

      // skip entirely empty rows
      if (dateRaw === null && plannedRaw === null && actualRaw === null) {
        skippedEmpty++;
        return;
      }

      const rowErrors: string[] = [];

      const date = parseDate(dateRaw);
      if (!date) rowErrors.push("Missing or invalid Date");

      const plannedPct = parsePct(plannedRaw);
      if (plannedPct === null) rowErrors.push("Missing or invalid Planned %");

      const actualPct = parsePct(actualRaw);
      if (actualPct === null) rowErrors.push("Missing or invalid Actual %");

      if (rowErrors.length > 0) {
        errors.push({ row: idx + headerRow + 1, errors: rowErrors });
        return;
      }

      valid.push({
        date: date!,
        period: normalizePeriod(getCell(row, ...PERIOD_KEYS)),
        plannedPct: plannedPct!,
        actualPct: actualPct!,
        notes: String(getCell(row, ...NOTES_KEYS) ?? "").trim(),
      });
    });

    const existingCount = await prisma.progressRecord.count({ where: { projectId } });

    if (preview) {
      return ok({
        sheetName,
        headerRow,
        totalRows: rawRows.length,
        validRows: valid.length,
        errorRows: errors.length,
        skippedEmpty,
        existingCount,
        errors,
        sample: valid.slice(0, 10),
      });
    }

    if (valid.length === 0) {
      return error(
        errors.length > 0
          ? `No valid rows to import (${errors.length} row${errors.length === 1 ? "" : "s"} with errors)`
          : "No valid rows to import"
      );
    }

    await prisma.progressRecord.createMany({
      data: valid.map((row) => ({
        projectId,
        date: new Date(row.date),
        period: row.period,
        plannedPct: row.plannedPct,
        actualPct: row.actualPct,
        notes: row.notes || null,
        recordedBy: session.userId,
      })),
    });

    await createAuditLog(
      session.userId,
      "CREATE",
      "PROGRESS",
      projectId,
      null,
      { imported: valid.length },
      projectId
    );

    return created({
      imported: valid.length,
      errors: errors.length,
      skippedEmpty,
      errorDetail: errors,
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
