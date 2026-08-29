"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { formatCurrency, formatDate, formatPercent } from "@/lib/utils";
import { AlertTriangle, TrendingUp, Clock } from "lucide-react";

interface DashData {
  kpis: { actualProgress: number; plannedProgress: number; progressVariance: number; actualCost: number; contractValue: number; cpi: number; openIssues: number; criticalActivities: number; };
  recentActivities: { id: string; name: string; plannedProgress: number; actualProgress: number; isCritical: boolean; finishDate: string }[];
}

export default function ControlCenterPage() {
  const { project } = useProject();
  const [data, setData] = useState<DashData | null>(null);
  const today = new Date();

  useEffect(() => {
    if (!project) return;
    fetch(`/api/dashboard?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setData(d.data));
  }, [project]);

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Project Control Center</h1>
        <p className="text-sm text-gray-500">
          {today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          {" · "}{project.name}
        </p>
      </div>

      {data && (
        <div className={`rounded-xl p-4 flex items-center justify-between ${data.kpis.progressVariance >= 0 ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${data.kpis.progressVariance >= 0 ? "bg-green-500 text-white" : "bg-red-500 text-white"}`}>
              {data.kpis.progressVariance >= 0 ? "▲" : "▼"}
            </div>
            <div>
              <div className={`font-bold text-lg ${data.kpis.progressVariance >= 0 ? "text-green-700" : "text-red-700"}`}>
                {data.kpis.progressVariance >= 0 ? "Project On Track" : "Project Behind Schedule"}
              </div>
              <div className="text-sm text-gray-600">
                {formatPercent(data.kpis.actualProgress)} actual vs {formatPercent(data.kpis.plannedProgress)} planned ({data.kpis.progressVariance >= 0 ? "+" : ""}{data.kpis.progressVariance.toFixed(1)}%)
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-center">
            <div><div className="text-2xl font-bold">{data.kpis.cpi.toFixed(2)}</div><div className="text-xs text-gray-500">CPI</div></div>
            <div><div className="text-2xl font-bold">{data.kpis.openIssues}</div><div className="text-xs text-gray-500">Open Issues</div></div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="py-3 px-4 bg-[#1E3A5F] rounded-t-xl">
            <CardTitle className="flex items-center gap-2 text-white text-sm"><Clock size={14} /> TODAY</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {data ? (
              <>
                {[
                  { label: "Critical Activities", value: data.kpis.criticalActivities, warn: data.kpis.criticalActivities > 0 },
                  { label: "Open Issues", value: data.kpis.openIssues, warn: data.kpis.openIssues > 0 },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between items-center p-2.5 bg-gray-50 rounded-lg">
                    <span className="text-sm text-gray-600">{item.label}</span>
                    <span className={`font-bold ${item.warn ? "text-red-600" : "text-green-600"}`}>{item.value}</span>
                  </div>
                ))}
              </>
            ) : <div className="text-gray-400 text-sm text-center py-4">Loading…</div>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href="/admin/daily-reports" className="block p-2.5 bg-[#1E3A5F] text-white rounded-lg text-xs font-medium text-center hover:bg-[#2D5282]">+ Daily Report</a>
              <a href="/admin/progress" className="block p-2.5 bg-[#E8740C] text-white rounded-lg text-xs font-medium text-center hover:bg-[#F59332]">Update Progress</a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3 px-4 bg-[#1E3A5F] rounded-t-xl">
            <CardTitle className="flex items-center gap-2 text-white text-sm"><TrendingUp size={14} /> THIS WEEK</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2">
            {data?.recentActivities.slice(0, 6).map((a) => (
              <div key={a.id} className="p-2.5 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <div className="text-xs font-medium text-gray-800 truncate flex-1">{a.name}</div>
                  {a.isCritical && <AlertTriangle size={12} className="text-red-500 flex-shrink-0 ml-1" />}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className="h-full bg-[#1E3A5F]/40 rounded-full" style={{ width: `${a.plannedProgress}%` }} />
                  </div>
                  <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${a.actualProgress >= a.plannedProgress ? "bg-green-500" : "bg-red-500"}`} style={{ width: `${a.actualProgress}%` }} />
                  </div>
                  <span className="text-xs text-gray-500 w-8 text-right">{a.actualProgress.toFixed(0)}%</span>
                </div>
              </div>
            )) || <div className="text-gray-400 text-sm text-center py-4">No activities</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3 px-4 bg-[#1E3A5F] rounded-t-xl">
            <CardTitle className="flex items-center gap-2 text-white text-sm"><Clock size={14} /> THIS MONTH</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {data && (
              <div className="space-y-3">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="text-xs text-blue-600 font-medium">Monthly Progress</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-3 bg-blue-200 rounded-full overflow-hidden">
                      <div className="h-full bg-[#1E3A5F] rounded-full" style={{ width: `${data.kpis.actualProgress}%` }} />
                    </div>
                    <span className="text-sm font-bold text-[#1E3A5F]">{data.kpis.actualProgress.toFixed(1)}%</span>
                  </div>
                </div>
                <div className="p-3 bg-green-50 rounded-lg">
                  <div className="text-xs text-green-600 font-medium">Actual Cost</div>
                  <div className="text-lg font-bold text-green-700 mt-1">{formatCurrency(data.kpis.actualCost)}</div>
                </div>
              </div>
            )}
            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold text-gray-500 uppercase">Quick Actions</div>
              {[
                { label: "View Schedule", href: "/admin/schedule", icon: "📅" },
                { label: "Generate Report", href: "/admin/reports", icon: "📄" },
                { label: "View BOQ", href: "/admin/boq", icon: "📋" },
              ].map((a) => (
                <a key={a.href} href={a.href} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-50 text-sm text-gray-700 group">
                  <span>{a.icon}</span>
                  <span className="group-hover:text-[#1E3A5F]">{a.label}</span>
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
