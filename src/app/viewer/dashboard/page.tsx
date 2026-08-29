"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { formatCurrency, formatDate, formatPercent } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Calendar, AlertTriangle } from "lucide-react";

interface DashData {
  project: { name: string; projectCode: string; location: string; startDate: string; completionDate: string };
  kpis: { contractValue: number; plannedProgress: number; actualProgress: number; progressVariance: number; cpi: number; spi: number; boqTotal: number; boqCompleted: number; openIssues: number; };
  sCurveData: { period: string; planned: number; actual: number }[];
  recentActivities: { id: string; name: string; plannedProgress: number; actualProgress: number; isCritical: boolean }[];
}

export default function ViewerDashboard() {
  const { project } = useProject();
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/dashboard?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setData(d.data))
      .finally(() => setLoading(false));
  }, [project]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin" />
    </div>
  );
  if (!data) return <div className="text-gray-500 text-center py-12">No project data available.</div>;

  const { kpis, sCurveData, recentActivities } = data;

  return (
    <div className="space-y-6">
      <div className="bg-[#1E3A5F] text-white rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{data.project.name}</h1>
            <p className="text-white/70 text-sm mt-1">{data.project.projectCode} · {data.project.location}</p>
            <div className="flex items-center gap-4 mt-3 text-sm text-white/70">
              <span className="flex items-center gap-1.5"><Calendar size={13} /> Start: {formatDate(data.project.startDate)}</span>
              <span className="flex items-center gap-1.5"><Calendar size={13} /> End: {formatDate(data.project.completionDate)}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-white/50">Contract Value</div>
            <div className="text-2xl font-bold text-[#E8740C]">{formatCurrency(kpis.contractValue)}</div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Planned Progress", value: formatPercent(kpis.plannedProgress) },
            { label: "Actual Progress",  value: formatPercent(kpis.actualProgress)  },
            { label: "SPI",              value: kpis.spi.toFixed(3)                 },
            { label: "Open Issues",      value: kpis.openIssues                     },
          ].map((k) => (
            <div key={k.label} className="bg-white/10 rounded-xl p-3">
              <div className="text-xs text-white/60">{k.label}</div>
              <div className="text-xl font-bold text-white mt-0.5">{k.value}</div>
            </div>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="py-5 space-y-4">
          <ProgressBar label="Planned Progress" value={kpis.plannedProgress} showValue color="blue" size="lg" />
          <ProgressBar label="Actual Progress" value={kpis.actualProgress} showValue
            color={kpis.actualProgress >= kpis.plannedProgress ? "green" : "red"} size="lg" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Project S-Curve</CardTitle></CardHeader>
        <CardContent>
          {sCurveData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No progress data recorded yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={sCurveData}>
                <defs>
                  <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1E3A5F" stopOpacity={0.15} /><stop offset="95%" stopColor="#1E3A5F" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#E8740C" stopOpacity={0.15} /><stop offset="95%" stopColor="#E8740C" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                <Legend />
                <Area type="monotone" dataKey="planned" stroke="#1E3A5F" fill="url(#gP)" strokeWidth={2} name="Planned %" />
                <Area type="monotone" dataKey="actual"  stroke="#E8740C" fill="url(#gA)" strokeWidth={2} name="Actual %" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Current Activities</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {recentActivities.length === 0
            ? <div className="text-center text-gray-400 py-6">No active activities.</div>
            : recentActivities.map((a) => (
              <div key={a.id} className="p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-gray-800">
                    {a.isCritical && <AlertTriangle size={13} className="text-red-500" />}
                    {a.name}
                  </div>
                  <span className="text-xs text-gray-500">{a.actualProgress.toFixed(0)}%</span>
                </div>
                <ProgressBar value={a.actualProgress} showValue={false} size="sm"
                  color={a.actualProgress >= a.plannedProgress ? "green" : "red"} />
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
