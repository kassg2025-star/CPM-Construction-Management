import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";
import { z } from "zod";

const activitySchema = z.object({
  projectId: z.string().uuid(),
  activityCode: z.string().min(1),
  name: z.string().min(1),
  startDate: z.string(),
  finishDate: z.string(),
  duration: z.number().int().positive(),
  weight: z.number().default(1),
  isMilestone: z.boolean().default(false),
  isCritical: z.boolean().default(false),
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
        ...data,
        startDate: new Date(data.startDate),
        finishDate: new Date(data.finishDate),
      },
    });
    await createAuditLog(session.userId, "CREATE", "ACTIVITY", activity.id, null, activity, data.projectId);
    return created(activity);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
