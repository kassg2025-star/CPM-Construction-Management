import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, unauthorized, forbidden, notFound, error, serverError } from "@/lib/api-response";

const WRITE_ROLES = [
  "SUPER_ADMIN",
  "PROJECT_MANAGER",
  "PLANNING_ENGINEER",
  "QUANTITY_SURVEYOR",
];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  try {
    const { id } = await params;
    const node = await prisma.wBSNode.findUnique({
      where: { id },
      include: {
        children: {
          orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
          select: { id: true, code: true, name: true, level: true, sortOrder: true },
        },
        _count: { select: { activities: true, boqItems: true } },
      },
    });
    if (!node) return notFound();
    return ok(node);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();

  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await prisma.wBSNode.findUnique({ where: { id } });
    if (!existing) return notFound();

    // Prevent a node from being its own parent
    if (body.parentId === id) return error("A node cannot be its own parent");

    const updated = await prisma.wBSNode.update({
      where: { id },
      data: {
        ...(body.code !== undefined && { code: body.code }),
        ...(body.name !== undefined && { name: body.name }),
        ...(body.description !== undefined && { description: body.description }),
        ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
        ...(body.level !== undefined && { level: body.level }),
        // parentId: null means move to root; undefined means leave unchanged
        ...("parentId" in body && { parentId: body.parentId ?? null }),
        updatedAt: new Date(),
      },
    });

    await createAuditLog(
      session.userId,
      "UPDATE",
      "WBS",
      id,
      existing,
      updated,
      existing.projectId
    );
    return ok(updated);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();

  try {
    const { id } = await params;
    const existing = await prisma.wBSNode.findUnique({
      where: { id },
      include: { _count: { select: { children: true, activities: true, boqItems: true } } },
    });
    if (!existing) return notFound();

    // Refuse if it has children — must delete children first
    if (existing._count.children > 0) {
      return error(
        `Cannot delete: this node has ${existing._count.children} child node(s). Delete or re-parent them first.`
      );
    }

    // Detach linked activities and BOQ items (set wbsNodeId to null)
    await Promise.all([
      prisma.activity.updateMany({
        where: { wbsNodeId: id },
        data: { wbsNodeId: null },
      }),
      prisma.bOQItem.updateMany({
        where: { wbsNodeId: id },
        data: { wbsNodeId: null },
      }),
    ]);

    await prisma.wBSNode.delete({ where: { id } });

    await createAuditLog(
      session.userId,
      "DELETE",
      "WBS",
      id,
      existing,
      null,
      existing.projectId
    );
    return ok({ deleted: true });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
