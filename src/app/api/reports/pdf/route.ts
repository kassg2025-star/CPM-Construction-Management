import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { unauthorized, serverError, error } from "@/lib/api-response";
import { createPDFReport, addPageNumbers, generateBOQReport } from "@/lib/pdf";
import autoTable from "jspdf-autotable";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const type = searchParams.get("type") || "PROGRESS";
    if (!projectId) return error("projectId required");

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { contract: true },
    });
    if (!project) return error("Project not found", 404);

    const meta = {
      projectName: project.name,
      projectCode: project.projectCode,
      title: `${type} Report`,
      date: new Date().toLocaleDateString("en-GB"),
      preparedBy: session.name,
    };

    let buffer: Uint8Array;

    if (type === "BOQ") {
      const items = await prisma.bOQItem.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: "asc" }, { boqNo: "asc" }],
      });
      buffer = generateBOQReport(meta, items);
    } else if (type === "PROGRESS") {
      const activities = await prisma.activity.findMany({ where: { projectId } });
      const doc = createPDFReport(meta);
      autoTable(doc, {
        startY: 46,
        head: [["Activity", "Planned %", "Actual %", "Variance %", "Status"]],
        body: activities.map((a) => [
          a.name,
          `${a.plannedProgress.toFixed(1)}%`,
          `${a.actualProgress.toFixed(1)}%`,
          `${(a.actualProgress - a.plannedProgress).toFixed(1)}%`,
          a.status,
        ]),
        headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8 },
        bodyStyles: { fontSize: 8 },
        margin: { left: 10, right: 10 },
      });
      addPageNumbers(doc);
      buffer = new Uint8Array(doc.output("arraybuffer"));
    } else {
      return error("Unknown report type");
    }

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${type}_Report_${project.projectCode}.pdf"`,
      },
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
