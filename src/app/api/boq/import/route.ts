import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

import { getSessionUser } from "@/lib/auth";

import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";

import { parseExcelBuffer, parseBOQSheet, parseBOQRow, validateBOQRow } from "@/lib/excel";

import type { ParsedBOQRow } from "@/lib/excel";



type ImportMode = "replace" | "add";



function buildBOQCreateData(

  projectId: string,

  row: ParsedBOQRow,

  sortOrder: number

) {

  return {

    projectId,

    boqNo: row.boqNo,

    description: row.description,

    unit: row.unit,

    rowType: row.rowType,

    originalQty: row.originalQty,

    rate: row.rate,

    originalAmount: row.originalAmount,

    revisedQty: row.originalQty,

    revisedAmount: row.originalAmount,

    executedQty: row.executedQty,

    progress: row.progress,

    earnedValue: row.executedQty * row.rate,

    sortOrder,

  };

}



async function deleteProjectBOQItems(tx: Prisma.TransactionClient, projectId: string) {

  const existing = await tx.bOQItem.findMany({

    where: { projectId },

    select: { id: true },

  });



  if (existing.length === 0) return 0;



  const itemIds = existing.map((item) => item.id);



  await tx.progressRecord.updateMany({

    where: { boqItemId: { in: itemIds } },

    data: { boqItemId: null },

  });

  await tx.bOQItem.deleteMany({ where: { projectId } });



  return existing.length;

}



export async function POST(req: NextRequest) {

  const session = await getSessionUser(req);

  if (!session) return unauthorized();

  if (["VIEWER", "CLIENT", "CONSULTANT"].includes(session.role)) return forbidden();



  try {

    const formData = await req.formData();

    const file = formData.get("file") as File;

    const projectId = formData.get("projectId") as string;

    const preview = formData.get("preview") === "true";

    const modeParam = formData.get("mode") as string | null;



    if (!file || !projectId) return error("file and projectId are required");



    const project = await prisma.project.findUnique({

      where: { id: projectId },

      select: { id: true },

    });

    if (!project) return error("Project not found");



    const buffer = await file.arrayBuffer();

    const wb = parseExcelBuffer(buffer);

    const { sheetName, headerRow, rows } = parseBOQSheet(wb);



    if (rows.length === 0) {

      return error(

        `No data rows found in sheet "${sheetName}". Check that the file has a header row with Description and It. No columns.`

      );

    }



    const errors: { row: number; errors: string[] }[] = [];

    const valid: ParsedBOQRow[] = [];

    let skippedEmpty = 0;



    rows.forEach((row, idx) => {

      const parsed = parseBOQRow(row, idx);

      if (!parsed) {

        skippedEmpty++;

        return;

      }



      const rowErrors = validateBOQRow(row);

      if (rowErrors.length > 0) {

        errors.push({ row: idx + headerRow + 1, errors: rowErrors });

        return;

      }



      valid.push(parsed);

    });



    const existingCount = await prisma.bOQItem.count({ where: { projectId } });



    if (preview) {

      return ok({

        preview: true,

        sheetName,

        headerRow,

        totalRows: rows.length,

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



    const mode: ImportMode | null =

      modeParam === "replace" || modeParam === "add" ? modeParam : null;

    if (!mode) return error("mode must be 'replace' or 'add'");



    const importLog = await prisma.importLog.create({

      data: {

        module: "BOQ",

        fileName: file.name,

        totalRows: rows.length,

        imported: 0,

        errors: errors.length,

        status: "PROCESSING",

        importedBy: session.userId,

      },

    });



    try {

      const result = await prisma.$transaction(async (tx) => {

        let deletedCount = 0;



        if (mode === "replace") {

          deletedCount = await deleteProjectBOQItems(tx, projectId);

        }



        let sortOffset = 0;

        if (mode === "add") {

          const maxSort = await tx.bOQItem.aggregate({

            where: { projectId },

            _max: { sortOrder: true },

          });

          sortOffset = (maxSort._max.sortOrder ?? -1) + 1;

        }



        await tx.bOQItem.createMany({

          data: valid.map((row) =>

            buildBOQCreateData(

              projectId,

              row,

              mode === "add" ? sortOffset + row.sortOrder : row.sortOrder

            )

          ),

        });



        return { imported: valid.length, deletedCount };

      });



      await prisma.importLog.update({

        where: { id: importLog.id },

        data: { imported: result.imported, status: "COMPLETED" },

      });



      return created({

        importLogId: importLog.id,

        mode,

        imported: result.imported,

        deleted: result.deletedCount,

        errors: errors.length,

        skippedEmpty,

        errorDetail: errors,

      });

    } catch (importError) {

      await prisma.importLog.update({

        where: { id: importLog.id },

        data: { status: "FAILED" },

      });

      throw importError;

    }

  } catch (e) {

    console.error(e);

    return serverError();

  }

}

