import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, serverError } from "@/lib/api-response";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT", "CONSULTANT"].includes(session.role)) return forbidden();

  try {
    const { id } = await params;
    const body = await req.json();
    const old = await prisma.bOQItem.findUnique({ where: { id } });
    if (!old) return notFound();

    // Track revision if qty or rate changed
    if (
      (body.revisedQty !== undefined && body.revisedQty !== old.revisedQty) ||
      (body.rate !== undefined && body.rate !== old.rate)
    ) {
      await prisma.bOQRevision.create({
        data: {
          boqItemId: id,
          oldQty: old.revisedQty ?? old.originalQty,
          newQty: body.revisedQty ?? old.revisedQty ?? old.originalQty,
          oldRate: old.rate,
          newRate: body.rate ?? old.rate,
          reason: body.revisionReason || "Manual update",
          revisedBy: session.userId,
        },
      });
    }

    const rate = body.rate ?? old.rate;
    const revisedQty = body.revisedQty ?? old.revisedQty ?? old.originalQty;

    const updated = await prisma.bOQItem.update({
      where: { id },
      data: {
        ...body,
        rate,
        revisedQty,
        revisedAmount: revisedQty * rate,
        updatedAt: new Date(),
      },
    });

    await createAuditLog(session.userId, "UPDATE", "BOQ", id, old, updated, old.projectId);
    return ok(updated);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR"].includes(session.role))
    return forbidden();

  const { id } = await params;
  const item = await prisma.bOQItem.findUnique({ where: { id } });
  if (!item) return notFound();

  await prisma.bOQItem.delete({ where: { id } });
  await createAuditLog(session.userId, "DELETE", "BOQ", id, item, null, item.projectId);
  return ok({ deleted: true });
}
