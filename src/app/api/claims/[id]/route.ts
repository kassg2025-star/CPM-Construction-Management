import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, serverError } from "@/lib/api-response";

const WRITE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR", "PLANNING_ENGINEER"];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();
  try {
    const { id } = await params;
    const body = await req.json();
    const old = await prisma.claim.findUnique({ where: { id } });
    if (!old) return notFound();
    const updated = await prisma.claim.update({
      where: { id },
      data: {
        ...body,
        submittedDate: body.submittedDate ? new Date(body.submittedDate) : undefined,
        resolvedDate:  "resolvedDate" in body ? (body.resolvedDate ? new Date(body.resolvedDate) : null) : undefined,
        updatedAt: new Date(),
      },
    });
    await createAuditLog(session.userId, "UPDATE", "CLAIM", id, old, updated, old.projectId);
    return ok(updated);
  } catch (e) { console.error(e); return serverError(); }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();
  try {
    const { id } = await params;
    const old = await prisma.claim.findUnique({ where: { id } });
    if (!old) return notFound();
    await prisma.claim.delete({ where: { id } });
    await createAuditLog(session.userId, "DELETE", "CLAIM", id, old, null, old.projectId);
    return ok({ deleted: true });
  } catch (e) { console.error(e); return serverError(); }
}
