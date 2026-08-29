import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { unauthorized, serverError } from "@/lib/api-response";
import { generateBOQExcel } from "@/lib/excel";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) return unauthorized();
    const items = await prisma.bOQItem.findMany({
      where: { projectId },
      orderBy: [{ sortOrder: "asc" }, { boqNo: "asc" }],
    });
    const buffer = generateBOQExcel(items);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="BOQ_Export.xlsx"`,
      },
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
