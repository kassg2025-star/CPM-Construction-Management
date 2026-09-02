import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, serverError } from "@/lib/api-response";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();
  try {
    const { id } = await params;
    const body = await req.json();
    const old = await prisma.activity.findUnique({ where: { id } });
    if (!old) return notFound();
    const updated = await prisma.activity.update({
      where: { id },
      data: {
        ...body,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        finishDate: body.finishDate ? new Date(body.finishDate) : undefined,
        baselineStartDate: body.baselineStartDate
          ? new Date(body.baselineStartDate)
          : body.baselineStartDate === null ? null : undefined,
        baselineFinishDate: body.baselineFinishDate
          ? new Date(body.baselineFinishDate)
          : body.baselineFinishDate === null ? null : undefined,
        updatedAt: new Date(),
      },
    });
    await createAuditLog(session.userId, "UPDATE", "ACTIVITY", id, old, updated, old.projectId);
    return ok(updated);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!["SUPER_ADMIN", "PROJECT_MANAGER", "PLANNING_ENGINEER"].includes(session.role)) return forbidden();
  const { id } = await params;
  const item = await prisma.activity.findUnique({ where: { id } });
  if (!item) return notFound();
  await prisma.activity.delete({ where: { id } });
  await createAuditLog(session.userId, "DELETE", "ACTIVITY", id, item, null, item.projectId);
  return ok({ deleted: true });
}
