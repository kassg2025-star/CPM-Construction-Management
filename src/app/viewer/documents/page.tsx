"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function ViewerDocuments() {
  const { project } = useProject();
  const [docs, setDocs] = useState<{ id: string; title: string; category: string; version: string; status: string; createdAt: string }[]>([]);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/documents?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setDocs((d.data || []).filter((doc: { status: string }) => doc.status === "APPROVED")));
  }, [project]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Project Documents</h1>
        <p className="text-sm text-gray-500">Approved documents available to viewers</p>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead><tr><Th>Title</Th><Th>Category</Th><Th>Version</Th><Th>Status</Th><Th>Date</Th></tr></Thead>
            <Tbody>
              {docs.length === 0
                ? <Tr><Td className="text-center py-10 text-gray-400" colSpan={5}>No approved documents yet.</Td></Tr>
                : docs.map((d) => (
                  <Tr key={d.id}>
                    <Td className="font-medium">{d.title}</Td>
                    <Td className="text-xs text-gray-600">{d.category}</Td>
                    <Td className="font-mono text-xs">v{d.version}</Td>
                    <Td>{statusBadge(d.status)}</Td>
                    <Td className="text-xs">{formatDate(d.createdAt)}</Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
