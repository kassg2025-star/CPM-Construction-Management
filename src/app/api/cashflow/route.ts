import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const WRITE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR", "ACCOUNTANT", "PLANNING_ENGINEER"];

const schema = z.object({
  projectId:                z.string().min(1),
  periodDate:               z.string(),   // ISO date string — first day of month
  label:                    z.string().min(1),
  plannedInflow:            z.number().default(0),
  actualInflow:             z.number().default(0),
  plannedCost:              z.number().default(0),
  actualCost:               z.number().default(0),
  cumulativePlannedInflow:  z.number().default(0),
  cumulativeActualInflow:   z.number().default(0),
  notes:                    z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");
  try {
    const rows = await prisma.cashFlowPeriod.findMany({
      where: { projectId },
      orderBy: { periodDate: "asc" },
    });
    return ok(rows);
  } catch (e) { console.error(e); return serverError(); }
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const data = schema.parse(body);

    // Upsert by projectId + periodDate so re-submitting a period updates rather than duplicates
    const row = await prisma.cashFlowPeriod.upsert({
      where: { projectId_periodDate: { projectId: data.projectId, periodDate: new Date(data.periodDate) } },
      update: {
        label:                   data.label,
        plannedInflow:           data.plannedInflow,
        actualInflow:            data.actualInflow,
        plannedCost:             data.plannedCost,
        actualCost:              data.actualCost,
        cumulativePlannedInflow: data.cumulativePlannedInflow,
        cumulativeActualInflow:  data.cumulativeActualInflow,
        notes:                   data.notes,
        updatedAt:               new Date(),
      },
      create: {
        ...data,
        periodDate: new Date(data.periodDate),
      },
    });
    await createAuditLog(session.userId, "UPSERT", "CASHFLOW", row.id, null, row, data.projectId);
    return created(row);
  } catch (e) { console.error(e); return serverError(); }
}
