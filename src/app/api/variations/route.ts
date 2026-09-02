import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const WRITE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR", "PLANNING_ENGINEER"];

const schema = z.object({
  projectId:      z.string().min(1),
  variationNo:    z.string().min(1),
  title:          z.string().min(1),
  description:    z.string().optional(),
  category:       z.string().default("SCOPE"),
  submittedDate:  z.string(),
  approvedDate:   z.string().nullable().optional(),
  originalAmount: z.number().default(0),
  approvedAmount: z.number().default(0),
  status:         z.string().default("SUBMITTED"),
  submittedBy:    z.string().optional(),
  approvedBy:     z.string().optional(),
  notes:          z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");
  try {
    const rows = await prisma.variation.findMany({
      where: { projectId },
      orderBy: { submittedDate: "desc" },
    });
    return ok(rows);
  } catch (e) { console.error(e); return serverError(); }
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!WRITE_ROLES.includes(session.role)) return forbidden();
  try {
    const body = await req.json();
    const data = schema.parse(body);
    const row = await prisma.variation.create({
      data: {
        ...data,
        submittedDate: new Date(data.submittedDate),
        approvedDate:  data.approvedDate ? new Date(data.approvedDate) : null,
      },
    });
    await createAuditLog(session.userId, "CREATE", "VARIATION", row.id, null, row, data.projectId);
    return created(row);
  } catch (e) { console.error(e); return serverError(); }
}
