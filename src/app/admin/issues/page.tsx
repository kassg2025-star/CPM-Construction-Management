"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Plus } from "lucide-react";

export default function IssuesPage() {
  const { project } = useProject();
  const [issues, setIssues] = useState<{ id: string; issueId: string; description: string; location?: string; priority: string; status: string; dueDate?: string; responsible?: { name: string } | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({ description: "", location: "", priority: "MEDIUM", dueDate: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/issues?projectId=${project.id}`);
    const d = await r.json();
    setIssues(d.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [project]);

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    await fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, ...form }),
    });
    setSaving(false);
    setAddModal(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Issue Tracker</h1>
          <p className="text-sm text-gray-500">{issues.filter((i) => i.status !== "CLOSED").length} open issues</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)}>Log Issue</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead><tr><Th>Issue ID</Th><Th>Description</Th><Th>Location</Th><Th>Priority</Th><Th>Due</Th><Th>Responsible</Th><Th>Status</Th></tr></Thead>
            <Tbody>
              {loading ? <Tr><Td className="text-center py-8" colSpan={7}>Loading…</Td></Tr>
              : issues.length === 0 ? <Tr><Td className="text-center py-10 text-gray-400" colSpan={7}>No issues logged.</Td></Tr>
              : issues.map((i) => (
                <Tr key={i.id}>
                  <Td className="font-mono text-xs text-[#1E3A5F]">{i.issueId}</Td>
                  <Td className="max-w-xs"><span className="truncate block">{i.description}</span></Td>
                  <Td className="text-xs">{i.location || "—"}</Td>
                  <Td>{statusBadge(i.priority)}</Td>
                  <Td className="text-xs">{i.dueDate ? formatDate(i.dueDate) : "—"}</Td>
                  <Td className="text-xs">{i.responsible?.name || "—"}</Td>
                  <Td>{statusBadge(i.status)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Log Issue" size="md"
        footer={<><Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button><Button onClick={handleAdd} loading={saving}>Log</Button></>}>
        <div className="space-y-4">
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}
              options={[{ value: "LOW", label: "Low" }, { value: "MEDIUM", label: "Medium" }, { value: "HIGH", label: "High" }, { value: "CRITICAL", label: "Critical" }]} />
            <Input label="Due Date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
