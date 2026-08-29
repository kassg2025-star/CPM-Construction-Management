import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const boqSchema = z.object({
  projectId: z.string().uuid(),
  boqNo: z.string().min(1),
  description: z.string().min(1),
  specification: z.string().optional(),
  unit: z.string().min(1),
  originalQty: z.number().positive(),
  rate: z.number().nonnegative(),
  sortOrder: z.number().int().default(0),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return ok([]);

  const items = await prisma.bOQItem.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: "asc" }, { boqNo: "asc" }],
  });

  return ok(items);
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (VIEWER_ROLES.includes(session.role)) return forbidden();

  try {
    const body = await req.json();
    const data = boqSchema.parse(body);
    const originalAmount = data.originalQty * data.rate;

    const item = await prisma.bOQItem.create({
      data: {
        ...data,
        originalAmount,
        revisedQty: data.originalQty,
        revisedAmount: originalAmount,
      },
    });

    await createAuditLog(session.userId, "CREATE", "BOQ", item.id, null, item, data.projectId);
    return created(item);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

const VIEWER_ROLES = ["VIEWER", "CLIENT", "CONSULTANT"];
const DELETE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR"];

export async function DELETE(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!DELETE_ROLES.includes(session.role)) return forbidden();

  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) return error("projectId is required");

    const items = await prisma.bOQItem.findMany({
      where: { projectId },
      select: { id: true },
    });

    if (items.length === 0) return ok({ deleted: 0 });

    const itemIds = items.map((item) => item.id);

    await prisma.$transaction([
      prisma.progressRecord.updateMany({
        where: { boqItemId: { in: itemIds } },
        data: { boqItemId: null },
      }),
      prisma.bOQItem.deleteMany({ where: { projectId } }),
    ]);

    await createAuditLog(
      session.userId,
      "DELETE_ALL",
      "BOQ",
      projectId,
      { deletedCount: items.length },
      null,
      projectId
    );

    return ok({ deleted: items.length });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
