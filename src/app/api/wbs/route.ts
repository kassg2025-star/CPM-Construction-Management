import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const wbsSchema = z.object({
  projectId: z.string().min(1),
  parentId: z.string().nullable().optional(),
  code: z.string().min(1),
  name: z.string().min(1),
  level: z.number().int().min(1).default(1),
  sortOrder: z.number().int().default(0),
  description: z.string().optional(),
});

const WRITE_ROLES = [
  "SUPER_ADMIN",
  "PROJECT_MANAGER",
  "PLANNING_ENGINEER",
  "QUANTITY_SURVEYOR",
];

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");

  try {
    const nodes = await prisma.wBSNode.findMany({
      where: { projectId },
      orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { code: "asc" }],
      select: {
        id: true,
        projectId: true,
        parentId: true,
        code: true,
        name: true,
        level: true,
        sortOrder: true,
        description: true,
        createdAt: true,
        _count: {
          select: { activities: true, boqItems: true, children: true },
        },
      },
    });
    return ok(nodes);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();

  try {
    const body = await req.json();
    const data = wbsSchema.parse(body);

    // Verify project exists
    const project = await prisma.project.findUnique({
      where: { id: data.projectId },
      select: { id: true },
    });
    if (!project) return error("Project not found");

    // If parentId provided, verify it belongs to same project
    if (data.parentId) {
      const parent = await prisma.wBSNode.findUnique({
        where: { id: data.parentId },
        select: { projectId: true, level: true },
      });
      if (!parent || parent.projectId !== data.projectId)
        return error("Parent WBS node not found in this project");
      // Auto-set level based on parent if not explicitly provided
      if (!body.level) data.level = parent.level + 1;
    }

    const node = await prisma.wBSNode.create({
      data: {
        projectId: data.projectId,
        parentId: data.parentId ?? null,
        code: data.code,
        name: data.name,
        level: data.level,
        sortOrder: data.sortOrder,
        description: data.description,
      },
    });

    await createAuditLog(
      session.userId,
      "CREATE",
      "WBS",
      node.id,
      null,
      node,
      data.projectId
    );
    return created(node);
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
