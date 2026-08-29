import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      contract: true,
      members: {
        include: { user: { select: { id: true, name: true, email: true, role: true } } },
      },
      _count: {
        select: { boqItems: true, activities: true, issues: true, documents: true },
      },
    },
  });

  if (!project) return notFound();
  return ok(project);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.role)) return forbidden();

  try {
    const { id } = await params;
    const body = await req.json();

    const old = await prisma.project.findUnique({ where: { id } });
    if (!old) return notFound();

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...body,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        completionDate: body.completionDate ? new Date(body.completionDate) : undefined,
        updatedAt: new Date(),
      },
    });

    await createAuditLog(session.userId, "UPDATE", "PROJECT", id, old, updated, id);
    return ok(updated);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
