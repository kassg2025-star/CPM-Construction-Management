import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, serverError } from "@/lib/api-response";
import { z } from "zod";

const projectSchema = z.object({
  name: z.string().min(1),
  projectCode: z.string().min(1),
  client: z.string().min(1),
  contractor: z.string().min(1),
  consultant: z.string().default(""),
  location: z.string().min(1),
  projectManager: z.string().min(1),
  startDate: z.string(),
  completionDate: z.string(),
  contractDuration: z.number().int().positive(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionUser(req);
    if (!session) return unauthorized();

    const { searchParams } = new URL(req.url);
    // Only compute _count aggregates when explicitly requested (e.g. admin project list page).
    // ProjectContext and viewer pages never need these counts, so omitting them saves
    // 3 COUNT sub-queries on every context-driven call.
    const includeCounts = searchParams.get("counts") === "true";

    const projects = await prisma.project.findMany({
      select: {
        id: true,
        projectCode: true,
        name: true,
        client: true,
        contractor: true,
        consultant: true,
        location: true,
        projectManager: true,
        startDate: true,
        completionDate: true,
        contractDuration: true,
        status: true,
        createdAt: true,
        contract: {
          select: { originalValue: true, valueIncludingVat: true, status: true },
        },
        ...(includeCounts
          ? { _count: { select: { boqItems: true, activities: true, issues: true } } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return ok(projects);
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
    const data = projectSchema.parse(body);

    const project = await prisma.project.create({
      data: {
        ...data,
        startDate: new Date(data.startDate),
        completionDate: new Date(data.completionDate),
      },
    });

    // Auto-add creator as project member
    await prisma.projectMember.create({
      data: { projectId: project.id, userId: session.userId, role: session.role },
    });

    await createAuditLog(session.userId, "CREATE", "PROJECT", project.id, null, project, project.id);
    return created(project);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
