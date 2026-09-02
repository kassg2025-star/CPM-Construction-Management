"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { ProgressBar } from "@/components/ui/progress-bar";
import { formatPercent } from "@/lib/utils";

export default function ViewerProgress() {
  const { project } = useProject();
  const [activities, setActivities] = useState<{
    id: string;
    name: string;
    activityCode: string;
    plannedProgress: number;
    actualProgress: number;
    weight: number;
    status: string;
  }[]>([]);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/activities?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setActivities(d.data || []));
  }, [project]);

  // Use weighted average — matches the dashboard calculation in /api/dashboard
  const totalWeight = activities.reduce((s, a) => s + (a.weight ?? 1), 0) || 1;
  const overall = activities.reduce((s, a) => s + (a.actualProgress * (a.weight ?? 1)) / totalWeight, 0);
  const planned = activities.reduce((s, a) => s + (a.plannedProgress * (a.weight ?? 1)) / totalWeight, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Project Progress</h1>

      <Card>
        <CardContent className="py-5 space-y-4">
          <ProgressBar label="Overall Planned Progress" value={planned} showValue size="lg" color="blue" />
          <ProgressBar label="Overall Actual Progress" value={overall} showValue size="lg"
            color={overall >= planned ? "green" : "red"} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Code</Th><Th>Activity</Th>
                <Th>Planned %</Th><Th>Actual %</Th><Th>Status</Th>
              </tr>
            </Thead>
            <Tbody>
              {activities.map((a) => (
                <Tr key={a.id}>
                  <Td className="font-mono text-xs">{a.activityCode}</Td>
                  <Td>{a.name}</Td>
                  <Td><ProgressBar value={a.plannedProgress} showValue={false} size="sm" className="w-20 inline-block" /> {a.plannedProgress.toFixed(0)}%</Td>
                  <Td><ProgressBar value={a.actualProgress} showValue={false} size="sm" className="w-20 inline-block" color={a.actualProgress >= a.plannedProgress ? "green" : "red"} /> {a.actualProgress.toFixed(0)}%</Td>
                  <Td><span className="text-xs bg-gray-100 px-2 py-0.5 rounded">{a.status}</span></Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
