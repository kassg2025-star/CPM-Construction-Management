import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, notFound, error, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");

  try {
    const contract = await prisma.contract.findUnique({
      where: { projectId },
    });
    // Return null data (not 404) so the UI can distinguish "no contract yet" from an error
    return ok(contract);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const existing = await prisma.contract.findUnique({ where: { projectId: body.projectId } });
    if (existing) {
      const updated = await prisma.contract.update({
        where: { projectId: body.projectId },
        data: { ...body, startDate: new Date(body.startDate), completionDate: new Date(body.completionDate), updatedAt: new Date() },
      });
      await createAuditLog(session.userId, "UPDATE", "CONTRACT", updated.id, existing, updated, body.projectId);
      return ok(updated);
    }
    const contract = await prisma.contract.create({
      data: { ...body, startDate: new Date(body.startDate), completionDate: new Date(body.completionDate) },
    });
    await createAuditLog(session.userId, "CREATE", "CONTRACT", contract.id, null, contract, body.projectId);
    return created(contract);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
