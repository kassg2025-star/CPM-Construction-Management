"use client";
import React from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, BarChart2, FileText } from "lucide-react";

export default function ViewerReports() {
  const { project } = useProject();
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Project Reports</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { title: "Progress Report", type: "PROGRESS", icon: <BarChart2 size={22} /> },
          { title: "BOQ Report", type: "BOQ", icon: <FileText size={22} /> },
          { title: "RFI Register", type: "RFI", icon: <FileText size={22} /> },
        ].map((r) => (
          <Card key={r.type}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 bg-[#1E3A5F] rounded-xl flex items-center justify-center text-white flex-shrink-0">
                {r.icon}
              </div>
              <div className="flex-1">
                <div className="font-semibold text-gray-900">{r.title}</div>
                <div className="text-xs text-gray-500 mt-0.5">PDF export</div>
              </div>
              <Button size="sm" leftIcon={<Download size={13} />}
                onClick={() => project && window.open(`/api/reports/pdf?projectId=${project.id}&type=${r.type}`, "_blank")}
                disabled={!project}>
                Download
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
