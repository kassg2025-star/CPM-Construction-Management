import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const WRITE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR", "PLANNING_ENGINEER"];

const schema = z.object({
  projectId:      z.string().min(1),
  claimNo:        z.string().min(1),
  title:          z.string().min(1),
  description:    z.string().optional(),
  claimType:      z.string().default("CONTRACTOR"),
  category:       z.string().default("EXTENSION"),
  amountClaimed:  z.number().default(0),
  amountSettled:  z.number().default(0),
  submittedDate:  z.string(),
  resolvedDate:   z.string().nullable().optional(),
  status:         z.string().default("SUBMITTED"),
  notes:          z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");
  try {
    const rows = await prisma.claim.findMany({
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
    const row = await prisma.claim.create({
      data: {
        ...data,
        submittedDate: new Date(data.submittedDate),
        resolvedDate:  data.resolvedDate ? new Date(data.resolvedDate) : null,
      },
    });
    await createAuditLog(session.userId, "CREATE", "CLAIM", row.id, null, row, data.projectId);
    return created(row);
  } catch (e) { console.error(e); return serverError(); }
}
