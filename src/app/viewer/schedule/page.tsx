"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function ViewerSchedule() {
  const { project } = useProject();
  const [activities, setActivities] = useState<{ id: string; activityCode: string; name: string; startDate: string; finishDate: string; duration: number; actualProgress: number; status: string; isMilestone: boolean }[]>([]);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/activities?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setActivities(d.data || []));
  }, [project]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Project Schedule</h1>
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Code</Th><Th>Activity</Th><Th>Start</Th><Th>Finish</Th><Th>Duration</Th><Th>Progress</Th><Th>Status</Th>
              </tr>
            </Thead>
            <Tbody>
              {activities.map((a) => (
                <Tr key={a.id}>
                  <Td className="font-mono text-xs">{a.activityCode}</Td>
                  <Td>{a.name} {a.isMilestone && <span className="text-xs bg-purple-100 text-purple-700 px-1.5 rounded ml-1">Milestone</span>}</Td>
                  <Td className="text-xs">{formatDate(a.startDate)}</Td>
                  <Td className="text-xs">{formatDate(a.finishDate)}</Td>
                  <Td className="text-xs">{a.duration}d</Td>
                  <Td>{a.actualProgress.toFixed(0)}%</Td>
                  <Td>{statusBadge(a.status)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
