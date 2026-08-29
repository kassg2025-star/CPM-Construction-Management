"use client";
import React, { useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download, BarChart2, Package, Shield, CheckSquare, DollarSign } from "lucide-react";

const REPORTS = [
  { type: "BOQ", title: "Bill of Quantities Report", description: "Complete BOQ with quantities, rates, amounts and progress", icon: <FileText size={24} />, color: "bg-[#1E3A5F]" },
  { type: "PROGRESS", title: "Progress Report", description: "Planned vs actual progress for all activities", icon: <BarChart2 size={24} />, color: "bg-[#E8740C]" },
  { type: "RFI", title: "RFI Register Report", description: "All RFIs with status and outstanding days", icon: <FileText size={24} />, color: "bg-blue-600" },
  { type: "COST", title: "Cost Report", description: "Budget vs actual cost with EVM analysis", icon: <DollarSign size={24} />, color: "bg-emerald-600" },
  { type: "RISK", title: "Risk Register Report", description: "All risks with probability, impact and mitigation", icon: <Shield size={24} />, color: "bg-red-600" },
  { type: "MATERIAL", title: "Material Stock Report", description: "Current stock levels and low stock alerts", icon: <Package size={24} />, color: "bg-purple-600" },
];

export default function ReportsPage() {
  const { project } = useProject();
  const [loading, setLoading] = useState<string | null>(null);

  const handleDownloadPDF = async (type: string) => {
    if (!project) return;
    setLoading(type);
    try {
      window.open(`/api/reports/pdf?projectId=${project.id}&type=${type}`, "_blank");
    } finally {
      setTimeout(() => setLoading(null), 1500);
    }
  };

  const handleDownloadExcel = async (type: string) => {
    if (!project) return;
    if (type === "BOQ") {
      window.open(`/api/boq/export?projectId=${project.id}`, "_blank");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Report Generation</h1>
        <p className="text-sm text-gray-500">Generate PDF and Excel reports for {project?.name}</p>
      </div>

      {!project && (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-700 text-sm">
          No project selected. Please select a project first.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {REPORTS.map((report) => (
          <Card key={report.type} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 ${report.color} rounded-xl flex items-center justify-center text-white flex-shrink-0`}>
                  {report.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-900 text-sm">{report.title}</div>
                  <div className="text-xs text-gray-500 mt-0.5 mb-3">{report.description}</div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<Download size={12} />}
                      loading={loading === report.type}
                      onClick={() => handleDownloadPDF(report.type)}
                      disabled={!project}
                    >
                      PDF
                    </Button>
                    {(report.type === "BOQ") && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Download size={12} />}
                        onClick={() => handleDownloadExcel(report.type)}
                        disabled={!project}
                      >
                        Excel
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick export section */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Quick Data Exports (Excel)</h3>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "BOQ.xlsx", href: `/api/boq/export?projectId=${project?.id}` },
              { label: "RFI Register.xlsx", href: "#" },
              { label: "Drawing Register.xlsx", href: "#" },
              { label: "Risk Register.xlsx", href: "#" },
            ].map((exp) => (
              <Button key={exp.label} size="sm" variant="outline" leftIcon={<Download size={12} />}
                onClick={() => project && exp.href !== "#" && window.open(exp.href, "_blank")}
                disabled={!project}>
                {exp.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
