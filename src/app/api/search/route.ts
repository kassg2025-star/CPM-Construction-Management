import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ok, unauthorized, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";
    const projectId = searchParams.get("projectId");
    if (!q || q.length < 2) return ok({ results: [] });

    const term = { contains: q, mode: "insensitive" as const };

    const [boq, activities, documents, issues] = await Promise.all([
      prisma.bOQItem.findMany({
        where: { projectId: projectId || undefined, description: term },
        select: { id: true, boqNo: true, description: true, unit: true },
        take: 5,
      }),
      prisma.activity.findMany({
        where: { projectId: projectId || undefined, name: term },
        select: { id: true, activityCode: true, name: true, status: true },
        take: 5,
      }),
      prisma.document.findMany({
        where: { projectId: projectId || undefined, title: term },
        select: { id: true, title: true, category: true, status: true },
        take: 5,
      }),
      prisma.issue.findMany({
        where: { projectId: projectId || undefined, description: term },
        select: { id: true, description: true, priority: true, status: true },
        take: 5,
      }),
    ]);

    return ok({
      results: [
        ...boq.map((i) => ({ ...i, type: "BOQ", link: "/admin/boq" })),
        ...activities.map((i) => ({ ...i, type: "Activity", link: "/admin/schedule" })),
        ...documents.map((i) => ({ ...i, type: "Document", link: "/admin/documents" })),
        ...issues.map((i) => ({ ...i, type: "Issue", link: "/admin/issues" })),
      ],
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
