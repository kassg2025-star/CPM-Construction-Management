import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ok, unauthorized, forbidden, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  if (!["SUPER_ADMIN", "PROJECT_MANAGER"].includes(session.role)) return forbidden();
  try {
    const { searchParams } = new URL(req.url);
    const module = searchParams.get("module");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = 50;
    const where = module ? { module } : {};
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);
    return ok({ logs, total, page, pages: Math.ceil(total / limit) });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
