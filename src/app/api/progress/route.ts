import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";
import { z } from "zod";

const progressSchema = z.object({
  projectId: z.string().uuid(),
  activityId: z.string().uuid().optional(),
  boqItemId: z.string().uuid().optional(),
  date: z.string(),
  period: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
  plannedPct: z.number().min(0).max(100),
  actualPct: z.number().min(0).max(100),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const records = await prisma.progressRecord.findMany({
    where: projectId ? { projectId } : {},
    orderBy: { date: "desc" },
    take: 100,
  });
  return ok(records);
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const data = progressSchema.parse(body);
    const record = await prisma.progressRecord.create({
      data: { ...data, date: new Date(data.date), recordedBy: session.userId },
    });
    // Update activity progress
    if (data.activityId) {
      await prisma.activity.update({
        where: { id: data.activityId },
        data: {
          actualProgress: data.actualPct,
          status: data.actualPct >= 100 ? "COMPLETED" : data.actualPct > 0 ? "IN_PROGRESS" : "NOT_STARTED",
        },
      });
    }
    // Update BOQ progress
    if (data.boqItemId) {
      const boq = await prisma.bOQItem.findUnique({ where: { id: data.boqItemId } });
      if (boq) {
        const execQty = (boq.originalQty * data.actualPct) / 100;
        await prisma.bOQItem.update({
          where: { id: data.boqItemId },
          data: { progress: data.actualPct, executedQty: execQty, earnedValue: execQty * boq.rate },
        });
      }
    }
    await createAuditLog(session.userId, "CREATE", "PROGRESS", record.id, null, record, data.projectId);
    return created(record);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
