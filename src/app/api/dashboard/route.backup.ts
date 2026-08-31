import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ok, unauthorized, notFound, serverError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  const session = await getSessionUser(req);
  if (!session) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) return notFound("projectId required");

    const [project, boqItems, activities, issues, progressRecords] =
      await Promise.all([
        prisma.project.findUnique({
          where: { id: projectId },
          include: { contract: true },
        }),
        prisma.bOQItem.findMany({ where: { projectId } }),
        prisma.activity.findMany({ where: { projectId } }),
        prisma.issue.findMany({ where: { projectId } }),
        prisma.progressRecord.findMany({
          where: { projectId },
          orderBy: { date: "desc" },
          take: 24,
        }),
      ]);

    if (!project) return notFound();

    const schedulableActivities = activities.filter((a) => !a.isHeader);

    const billableBoqItems = boqItems.filter(
      (i) => !i.rowType || i.rowType === "ITEM"
    );

    // ── BOQ calculations ────────────────────────────────────────────────────
    const contractValue = project.contract?.originalValue ?? 0;
    const boqTotal      = billableBoqItems.reduce((s, i) => s + i.originalAmount, 0);
    const boqCompleted  = billableBoqItems.reduce((s, i) => s + i.earnedValue, 0);
    const boqRemaining  = boqTotal - boqCompleted;

    // ── Progress calculations ──────────────────────────────────────────────
    const totalWeight   = schedulableActivities.reduce((s, a) => s + a.weight, 0) || 1;
    const plannedPct    = schedulableActivities.reduce((s, a) => s + (a.plannedProgress * a.weight) / totalWeight, 0);
    const actualPct     = schedulableActivities.reduce((s, a) => s + (a.actualProgress  * a.weight) / totalWeight, 0);

    // ── EVM ───────────────────────────────────────────────────────────────
    const pv            = (plannedPct / 100) * contractValue;
    const ev            = (actualPct  / 100) * contractValue;
    const ac            = billableBoqItems.reduce((s, i) => s + i.actualCost, 0);
    const cpi           = ac > 0 ? ev / ac : 1;
    const spi           = pv > 0 ? ev / pv : 1;

    // ── S-Curve data from progress records ────────────────────────────────
    const sCurveMap = new Map<string, { planned: number; actual: number }>();
    for (const r of progressRecords) {
      const key = r.date.toISOString().substring(0, 7);
      const existing = sCurveMap.get(key) ?? { planned: 0, actual: 0 };
      sCurveMap.set(key, {
        planned: Math.max(existing.planned, r.plannedPct),
        actual:  Math.max(existing.actual,  r.actualPct),
      });
    }
    const sCurveData = Array.from(sCurveMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, v]) => ({ period, ...v }));

    // ── Recent activities ─────────────────────────────────────────────────
    const recentActivities = schedulableActivities
      .filter((a) => a.status !== "COMPLETED")
      .slice(0, 10)
      .map((a) => ({
        id:              a.id,
        name:            a.name,
        plannedProgress: a.plannedProgress,
        actualProgress:  a.actualProgress,
        isCritical:      a.isCritical,
        finishDate:      a.finishDate,
      }));

    return ok({
      project: {
        id:             project.id,
        name:           project.name,
        projectCode:    project.projectCode,
        location:       project.location,
        startDate:      project.startDate,
        completionDate: project.completionDate,
        status:         project.status,
      },
      kpis: {
        contractValue,
        currentContractValue:   contractValue,
        boqTotal,
        boqCompleted,
        boqRemaining,
        plannedProgress:    +plannedPct.toFixed(2),
        actualProgress:     +actualPct.toFixed(2),
        progressVariance:   +(actualPct - plannedPct).toFixed(2),
        cpi:                +cpi.toFixed(3),
        spi:                +spi.toFixed(3),
        actualCost:         +ac.toFixed(2),
        forecastFinalCost:  cpi > 0 ? +(contractValue / cpi).toFixed(2) : contractValue,
        openIssues:         issues.filter((i) => i.status !== "CLOSED").length,
        criticalActivities: schedulableActivities.filter((a) => a.isCritical && a.status !== "COMPLETED").length,
        // Placeholders for modules to be built later
        openRFIs:           0,
        overdueRFIs:        0,
        openNCRs:           0,
        openSafetyIssues:   0,
        amountCertified:    0,
        amountPaid:         0,
        outstandingPayment: 0,
        committedCost:      ac,
        highRisks:          0,
      },
      sCurveData,
      recentActivities,
    });
  } catch (e) {
    console.error(e);
    return serverError();
  }
}
