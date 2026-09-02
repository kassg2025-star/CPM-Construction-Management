import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, createAuditLog } from "@/lib/auth";
import { ok, created, unauthorized, forbidden, error, serverError } from "@/lib/api-response";
import { z } from "zod";

const WRITE_ROLES = ["SUPER_ADMIN", "PROJECT_MANAGER", "QUANTITY_SURVEYOR", "ACCOUNTANT"];

const schema = z.object({
  projectId:         z.string().min(1),
  ipcNo:             z.number().int().positive(),
  periodFrom:        z.string(),
  periodTo:          z.string(),
  submittedDate:     z.string(),
  certifiedDate:     z.string().nullable().optional(),
  paidDate:          z.string().nullable().optional(),
  grossValuation:    z.number().default(0),
  previousCertified: z.number().default(0),
  thisCertificate:   z.number().default(0),
  retentionHeld:     z.number().default(0),
  advanceRecovery:   z.number().default(0),
  netPayable:        z.number().default(0),
  amountPaid:        z.number().default(0),
  status:            z.string().default("DRAFT"),
  notes:             z.string().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return error("projectId required");
  try {
    const rows = await prisma.iPC.findMany({
      where: { projectId },
      orderBy: { ipcNo: "asc" },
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

    // Auto-calculate thisCertificate if not provided
    const thisCert = data.thisCertificate || (data.grossValuation - data.previousCertified);
    // netPayable = thisCertificate - retentionHeld - advanceRecovery
    const net = data.netPayable || (thisCert - data.retentionHeld - data.advanceRecovery);

    const row = await prisma.iPC.create({
      data: {
        ...data,
        thisCertificate: thisCert,
        netPayable: net,
        periodFrom:    new Date(data.periodFrom),
        periodTo:      new Date(data.periodTo),
        submittedDate: new Date(data.submittedDate),
        certifiedDate: data.certifiedDate ? new Date(data.certifiedDate) : null,
        paidDate:      data.paidDate      ? new Date(data.paidDate)      : null,
      },
    });
    await createAuditLog(session.userId, "CREATE", "IPC", row.id, null, row, data.projectId);
    return created(row);
  } catch (e) { console.error(e); return serverError(); }
}
