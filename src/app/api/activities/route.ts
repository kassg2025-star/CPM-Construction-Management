import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";
import { z } from "zod";

const activitySchema = z.object({
  projectId: z.string().min(1),
  wbsNodeId: z.string().optional().nullable(),
  activityCode: z.string().min(1),
  name: z.string().min(1),
  startDate: z.string(),
  finishDate: z.string(),
  duration: z.number().int().positive(),
  weight: z.number().default(1),
  isMilestone: z.boolean().default(false),
  isCritical: z.boolean().default(false),
  baselineStartDate: z.string().optional().nullable(),
  baselineFinishDate: z.string().optional().nullable(),
  totalFloat: z.number().optional().nullable(),
  freeFloat: z.number().optional().nullable(),
  predecessors: z.any().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  try {
    const activities = await prisma.activity.findMany({
      where: projectId ? { projectId } : {},
      orderBy: [{ sortOrder: "asc" }, { startDate: "asc" }],
      select: {
        id: true,
        projectId: true,
        activityCode: true,
        name: true,
        startDate: true,
        finishDate: true,
        duration: true,
        plannedProgress: true,
        actualProgress: true,
        weight: true,
        isMilestone: true,
        isCritical: true,
        status: true,
        isHeader: true,
        sortOrder: true,
        wbsNodeId: true,
        baselineStartDate: true,
        baselineFinishDate: true,
        totalFloat: true,
      },
    });
    return ok(activities);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const data = activitySchema.parse(body);
    const activity = await prisma.activity.create({
      data: {
        projectId: data.projectId,
        wbsNodeId: data.wbsNodeId ?? null,
        activityCode: data.activityCode,
        name: data.name,
        startDate: new Date(data.startDate),
        finishDate: new Date(data.finishDate),
        duration: data.duration,
        weight: data.weight,
        isMilestone: data.isMilestone,
        isCritical: data.isCritical,
        baselineStartDate: data.baselineStartDate ? new Date(data.baselineStartDate) : null,
        baselineFinishDate: data.baselineFinishDate ? new Date(data.baselineFinishDate) : null,
        totalFloat: data.totalFloat ?? null,
        freeFloat: data.freeFloat ?? null,
        predecessors: data.predecessors ?? null,
      },
    });
    await createAuditLog(session.userId, "CREATE", "ACTIVITY", activity.id, null, activity, data.projectId);
    return created(activity);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
