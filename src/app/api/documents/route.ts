import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const category = searchParams.get("category");
  const docs = await prisma.document.findMany({
    where: {
      ...(projectId ? { projectId } : {}),
      ...(category ? { category } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
  return ok(docs);
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const doc = await prisma.document.create({
      data: {
        projectId: body.projectId,
        category: body.category || "GENERAL",
        title: body.title,
        description: body.description,
        version: body.version || "1.0",
        status: body.status || "DRAFT",
        fileId: body.fileId,
        tags: body.tags || [],
        uploadedBy: session.userId,
      },
    });
    await createAuditLog(session.userId, "CREATE", "DOCUMENT", doc.id, null, doc, body.projectId);
    return created(doc);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
