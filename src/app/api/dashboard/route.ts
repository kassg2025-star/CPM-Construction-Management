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

    if (!projectId) {
      return notFound("projectId required");
    }

    const [project, boqItems, activities, openIssues, progressRecords] =
      await Promise.all([
        prisma.project.findUnique({
          where: { id: projectId },
          select: {
            id: true,
            name: true,
            projectCode: true,
            location: true,
            startDate: true,
            completionDate: true,
            status: true,
            contract: {
              select: {
                originalValue: true,
                approvedVariations: true,
                currentValue: true,
                certifiedToDate: true,
                paidToDate: true,
                retentionPercent: true,
                revisedCompletionDate: true,
              },
            },
          },
        }),

        prisma.bOQItem.findMany({
          where: {
            projectId,
            rowType: "ITEM",
          },
          select: {
            originalAmount: true,
            earnedValue: true,
            actualCost: true,
          },
        }),

        prisma.activity.findMany({
          where: {
            projectId,
            isHeader: false,
          },
          select: {
            id: true,
            name: true,
            plannedProgress: true,
            actualProgress: true,
            weight: true,
            isCritical: true,
            status: true,
            finishDate: true,
          },
        }),

        // Count open issues directly in the database — avoids loading all issue rows
        // just to filter them in JavaScript.
        prisma.issue.count({
          where: { projectId, status: { not: "CLOSED" } },
        }),

        prisma.progressRecord.findMany({
          where: {
            projectId,
          },
          select: {
            date: true,
            plannedPct: true,
            actualPct: true,
          },
          orderBy: {
            date: "desc",
          },
          take: 24,
        }),
      ]);

    if (!project) {
      return notFound();
    }

    const contractValue = project.contract?.originalValue ?? 0;
    // currentContractValue = original + approved variations
    const currentContractValue =
      project.contract?.currentValue && project.contract.currentValue > 0
        ? project.contract.currentValue
        : contractValue + (project.contract?.approvedVariations ?? 0);

    // BOQ calculations
    const boqTotal = boqItems.reduce(
      (sum, item) => sum + item.originalAmount,
      0
    );

    const boqCompleted = boqItems.reduce(
      (sum, item) => sum + item.earnedValue,
      0
    );

    const boqRemaining = boqTotal - boqCompleted;

    // Progress calculations
    const totalWeight =
      activities.reduce((sum, activity) => sum + activity.weight, 0) || 1;

    const plannedPct = activities.reduce(
      (sum, activity) =>
        sum + (activity.plannedProgress * activity.weight) / totalWeight,
      0
    );

    const actualPct = activities.reduce(
      (sum, activity) =>
        sum + (activity.actualProgress * activity.weight) / totalWeight,
      0
    );

    // Earned Value Management — use currentContractValue so variations are reflected
    const pv = (plannedPct / 100) * currentContractValue;
    const ev = (actualPct / 100) * currentContractValue;

    const actualCost = boqItems.reduce(
      (sum, item) => sum + item.actualCost,
      0
    );

    const cpi = actualCost > 0 ? ev / actualCost : 1;
    const spi = pv > 0 ? ev / pv : 1;

    // S-Curve
    const sCurveMap = new Map<
      string,
      { planned: number; actual: number }
    >();

    for (const record of progressRecords) {
      const key = record.date.toISOString().substring(0, 7);

      const existing = sCurveMap.get(key) ?? {
        planned: 0,
        actual: 0,
      };

      sCurveMap.set(key, {
        planned: Math.max(existing.planned, record.plannedPct),
        actual: Math.max(existing.actual, record.actualPct),
      });
    }

    const sCurveData = Array.from(sCurveMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, values]) => ({
        period,
        ...values,
      }));

    // Recent activities
    const recentActivities = activities
      .filter((activity) => activity.status !== "COMPLETED")
      .slice(0, 10)
      .map((activity) => ({
        id: activity.id,
        name: activity.name,
        plannedProgress: activity.plannedProgress,
        actualProgress: activity.actualProgress,
        isCritical: activity.isCritical,
        finishDate: activity.finishDate,
      }));

    // openIssues is already a number from prisma.issue.count() above.

    const criticalActivities = activities.filter(
      (activity) =>
        activity.isCritical && activity.status !== "COMPLETED"
    ).length;

    return ok({
      project: {
        id: project.id,
        name: project.name,
        projectCode: project.projectCode,
        location: project.location,
        startDate: project.startDate,
        completionDate: project.completionDate,
        status: project.status,
      },

      kpis: {
        contractValue,
        currentContractValue,

        boqTotal,
        boqCompleted,
        boqRemaining,

        plannedProgress: +plannedPct.toFixed(2),
        actualProgress: +actualPct.toFixed(2),
        progressVariance: +(actualPct - plannedPct).toFixed(2),

        cpi: +cpi.toFixed(3),
        spi: +spi.toFixed(3),

        actualCost: +actualCost.toFixed(2),

        forecastFinalCost:
          cpi > 0
            ? +(currentContractValue / cpi).toFixed(2)
            : currentContractValue,

        openIssues,
        criticalActivities,

        openRFIs: 0,
        overdueRFIs: 0,
        openNCRs: 0,
        openSafetyIssues: 0,

        amountCertified: +(project.contract?.certifiedToDate ?? 0).toFixed(2),
        amountPaid: +(project.contract?.paidToDate ?? 0).toFixed(2),
        outstandingPayment: +(
          (project.contract?.certifiedToDate ?? 0) -
          (project.contract?.paidToDate ?? 0)
        ).toFixed(2),

        committedCost: +actualCost.toFixed(2),
        approvedVariations: +(project.contract?.approvedVariations ?? 0).toFixed(2),
        retentionPercent: project.contract?.retentionPercent ?? 5,
        revisedCompletionDate: project.contract?.revisedCompletionDate ?? null,

        highRisks: 0,
      },

      sCurveData,
      recentActivities,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return serverError();
  }
}