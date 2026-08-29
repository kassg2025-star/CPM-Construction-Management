import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { unauthorized, error, serverError } from "@/lib/api-response";
import { generateScheduleExcel, generateScheduleCSV } from "@/lib/excel";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const format = (searchParams.get("format") || "xlsx").toLowerCase();

    if (!projectId) return error("projectId is required");

    const activities = await prisma.activity.findMany({
      where: { projectId },
      orderBy: [{ startDate: "asc" }, { activityCode: "asc" }],
    });

    if (format === "csv") {
      const csv = generateScheduleCSV(activities);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="Schedule_Export.csv"`,
        },
      });
    }

    const buffer = generateScheduleExcel(activities);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Schedule_Export.xlsx"`,
      },
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
