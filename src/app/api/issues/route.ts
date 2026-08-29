import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const issues = await prisma.issue.findMany({
    where: projectId ? { projectId } : {},
    orderBy: { createdAt: "desc" },
  });
  return ok(issues);
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (["VIEWER", "CLIENT"].includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const issue = await prisma.issue.create({
      data: {
        projectId: body.projectId,
        description: body.description,
        location: body.location,
        priority: body.priority || "MEDIUM",
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
        status: "OPEN",
      },
    });
    await createAuditLog(session.userId, "CREATE", "ISSUE", issue.id, null, issue, body.projectId);
    return created(issue);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
