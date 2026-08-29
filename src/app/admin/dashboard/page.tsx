"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { KPICard } from "@/components/dashboard/KPICard";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { formatCurrency, formatPercent, formatDate } from "@/lib/utils";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  DollarSign, TrendingUp, AlertTriangle, FileText,
  Clock, Activity,
} from "lucide-react";

interface DashboardData {
  project: {
    id: string; name: string; projectCode: string; location: string;
    startDate: string; completionDate: string; status: string;
  };
  kpis: {
    contractValue: number; boqTotal: number; boqCompleted: number; boqRemaining: number;
    plannedProgress: number; actualProgress: number; progressVariance: number;
    cpi: number; spi: number; actualCost: number; forecastFinalCost: number;
    openIssues: number; criticalActivities: number;
    openRFIs: number; overdueRFIs: number;
    amountCertified: number; outstandingPayment: number;
    highRisks: number;
  };
  sCurveData: { period: string; planned: number; actual: number }[];
  recentActivities: {
    id: string; name: string; plannedProgress: number;
    actualProgress: number; isCritical: boolean; finishDate: string;
  }[];
}

export default function AdminDashboard() {
  const { project } = useProject();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(() => {
    if (!project) return;
    setLoading(true);
    fetch(`/api/dashboard?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setData(d.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [project]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const onBoqImported = () => loadDashboard();
    window.addEventListener("cpm:boq-imported", onBoqImported);
    return () => window.removeEventListener("cpm:boq-imported", onBoqImported);
  }, [loadDashboard]);

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="text-gray-400 text-lg">No project found.</div>
        <a href="/admin/project" className="text-blue-600 hover:underline text-sm">
          Create a project →
        </a>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) return <div className="text-gray-500 p-6">Failed to load dashboard data.</div>;

  const { kpis, sCurveData, recentActivities } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{data.project.name}</h1>
          <p className="text-sm text-gray-500">
            {data.project.projectCode} · {data.project.location}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Clock size={14} />
          {formatDate(data.project.startDate)} — {formatDate(data.project.completionDate)}
        </div>
      </div>

      {/* KPI Row 1 — Financial */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard
          title="Contract Value"
          value={formatCurrency(kpis.contractValue)}
          subtitle="Original contract"
          icon={<DollarSign size={20} />}
          color="navy"
        />
        <KPICard
          title="BOQ Value"
          value={formatCurrency(kpis.boqTotal)}
          subtitle="Total BOQ amount"
          icon={<DollarSign size={20} />}
          color="navy"
        />
        <KPICard
          title="Completed BOQ"
          value={formatCurrency(kpis.boqCompleted)}
          subtitle="Earned value"
          icon={<TrendingUp size={20} />}
          color="green"
        />
        <KPICard
          title="Remaining BOQ"
          value={formatCurrency(kpis.boqRemaining)}
          subtitle="Yet to complete"
          icon={<DollarSign size={20} />}
          color="orange"
        />
      </div>

      {/* KPI Row 2 — Progress */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard
          title="Planned Progress"
          value={formatPercent(kpis.plannedProgress)}
          icon={<Activity size={20} />}
          color="navy"
        />
        <KPICard
          title="Actual Progress"
          value={formatPercent(kpis.actualProgress)}
          trend={{ value: kpis.progressVariance, label: "vs planned" }}
          icon={<Activity size={20} />}
          color={kpis.progressVariance >= 0 ? "green" : "red"}
        />
        <KPICard
          title="CPI"
          value={kpis.cpi.toFixed(3)}
          subtitle={kpis.cpi >= 1 ? "Under budget" : "Over budget"}
          icon={<TrendingUp size={20} />}
          color={kpis.cpi >= 1 ? "green" : "red"}
        />
        <KPICard
          title="Open Issues"
          value={kpis.openIssues}
          subtitle={`${kpis.criticalActivities} critical activities`}
          icon={<AlertTriangle size={20} />}
          color={kpis.openIssues > 0 ? "red" : "green"}
        />
      </div>

      {/* Progress bars */}
      <Card>
        <CardContent className="py-5 space-y-4">
          <ProgressBar
            label="Planned Progress"
            value={kpis.plannedProgress}
            showValue
            color="blue"
            size="lg"
          />
          <ProgressBar
            label="Actual Progress"
            value={kpis.actualProgress}
            showValue
            color={kpis.actualProgress >= kpis.plannedProgress ? "green" : "red"}
            size="lg"
          />
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* S-Curve */}
        <Card>
          <CardHeader>
            <CardTitle>S-Curve — Planned vs Actual Progress</CardTitle>
          </CardHeader>
          <CardContent>
            {sCurveData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
                No progress data yet. Update activities to see the S-Curve.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={sCurveData}>
                  <defs>
                    <linearGradient id="gPlanned" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1E3A5F" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#1E3A5F" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gActual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E8740C" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#E8740C" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                  <Legend />
                  <Area type="monotone" dataKey="planned" stroke="#1E3A5F" fill="url(#gPlanned)" strokeWidth={2} name="Planned %" />
                  <Area type="monotone" dataKey="actual" stroke="#E8740C" fill="url(#gActual)" strokeWidth={2} name="Actual %" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* BOQ breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>BOQ Progress Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Total BOQ",   value: formatCurrency(kpis.boqTotal),     color: "bg-[#1E3A5F]" },
                { label: "Completed",   value: formatCurrency(kpis.boqCompleted),  color: "bg-[#E8740C]" },
                { label: "Remaining",   value: formatCurrency(kpis.boqRemaining),  color: "bg-gray-400" },
              ].map((item) => (
                <div key={item.label} className="p-3 bg-gray-50 rounded-lg">
                  <div className={`w-3 h-3 rounded-full ${item.color} mb-1`} />
                  <div className="text-xs text-gray-500">{item.label}</div>
                  <div className="text-sm font-semibold text-gray-900 mt-0.5">{item.value}</div>
                </div>
              ))}
            </div>
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-xs text-gray-500 mb-2">BOQ Completion</div>
              <ProgressBar
                value={kpis.boqTotal > 0 ? (kpis.boqCompleted / kpis.boqTotal) * 100 : 0}
                showValue
                size="lg"
                color={kpis.boqCompleted / Math.max(kpis.boqTotal, 1) >= 0.5 ? "green" : "orange"}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Current Activities</CardTitle>
          <a href="/admin/schedule" className="text-xs text-blue-600 hover:underline">
            View All
          </a>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">Activity</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">Planned %</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">Actual %</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600">Finish</th>
                </tr>
              </thead>
              <tbody>
                {recentActivities.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-400 text-sm">
                      No activities yet. Add activities in the Schedule module.
                    </td>
                  </tr>
                ) : (
                  recentActivities.map((a) => (
                    <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          {a.isCritical && (
                            <span className="w-1.5 h-1.5 bg-red-500 rounded-full flex-shrink-0" />
                          )}
                          <span className="text-gray-800 text-xs max-w-[200px] truncate">{a.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2 min-w-[100px]">
                          <ProgressBar value={a.plannedProgress} size="sm" className="flex-1" showValue={false} />
                          <span className="text-xs text-gray-600 w-10">{a.plannedProgress.toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2 min-w-[100px]">
                          <ProgressBar
                            value={a.actualProgress}
                            size="sm"
                            className="flex-1"
                            showValue={false}
                            color={a.actualProgress < a.plannedProgress - 5 ? "red" : "green"}
                          />
                          <span className="text-xs text-gray-600 w-10">{a.actualProgress.toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">{formatDate(a.finishDate)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
