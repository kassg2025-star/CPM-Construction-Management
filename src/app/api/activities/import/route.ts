import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import {
  parseExcelBuffer,
  parseScheduleSheet,
  parseScheduleRow,
  validateScheduleRow,
} from "@/lib/excel";
import type { ParsedScheduleRow } from "@/lib/excel";

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const projectId = formData.get("projectId") as string;
    const preview = formData.get("preview") === "true";
    const replace = formData.get("replace") === "true";

    if (!file || !projectId) return error("file and projectId are required");

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, startDate: true },
    });
    if (!project) return error("Project not found");

    const defaultDate = project.startDate.toISOString().split("T")[0];

    const buffer = await file.arrayBuffer();
    const wb = parseExcelBuffer(buffer);
    const { sheetName, headerRow, rows } = parseScheduleSheet(wb);

    if (rows.length === 0) {
      return error(
        `No data rows found in sheet "${sheetName}". Check that the file has Activity Code, Activity Name, and Start Date columns.`
      );
    }

    const errors: { row: number; errors: string[] }[] = [];
    const valid: ParsedScheduleRow[] = [];
    let skippedEmpty = 0;

    rows.forEach((row, idx) => {
      const parsed = parseScheduleRow(row, idx, { defaultDate });
      if (!parsed) {
        skippedEmpty++;
        return;
      }

      const rowErrors = validateScheduleRow(row);
      if (rowErrors.length > 0) {
        errors.push({ row: idx + headerRow + 1, errors: rowErrors });
        return;
      }

      valid.push(parsed);
    });

    const headerRows = valid.filter((row) => row.isHeader).length;
    const taskRows = valid.length - headerRows;

    const existingCount = await prisma.activity.count({ where: { projectId } });

    if (preview) {
      return ok({
        preview: true,
        sheetName,
        headerRow,
        totalRows: rows.length,
        validRows: valid.length,
        taskRows,
        headerRows,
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

    // Use sequential operations — pgbouncer transaction-mode pooling (port 6543)
    // does not support Prisma interactive transactions ($transaction callback style).
    if (replace) {
      // Delete progress records first (no onDelete cascade on activityId FK)
      await prisma.progressRecord.deleteMany({ where: { projectId } });
      await prisma.activity.deleteMany({ where: { projectId } });
    }

    // Batch-create all valid rows in one statement
    await prisma.activity.createMany({
      data: valid.map((row) => ({
        projectId,
        activityCode: row.activityCode,
        name: row.name,
        startDate: new Date(row.startDate),
        finishDate: new Date(row.finishDate),
        duration: row.duration,
        plannedProgress: row.plannedProgress,
        actualProgress: row.actualProgress,
        weight: row.weight,
        isMilestone: row.isMilestone,
        isCritical: row.isCritical,
        isHeader: row.isHeader,
        sortOrder: row.sortOrder,
        status: row.status,
      })),
    });

    return created({
      imported: valid.length,
      replaced: replace,
      errors: errors.length,
      skippedEmpty,
      errorDetail: errors,
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
