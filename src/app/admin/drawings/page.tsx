"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Plus, FileText } from "lucide-react";

interface Drawing {
  id: string; drawingNo: string; title: string; discipline: string;
  revision: string; drawingDate?: string; status: string;
  uploadedBy?: string; approvedBy?: string;
  revisions: { revision: string; uploadedAt: string }[];
}

const DISCIPLINES = ["ARCHITECTURAL", "STRUCTURAL", "CIVIL", "MECHANICAL", "ELECTRICAL", "PLUMBING", "HVAC", "LANDSCAPE", "SURVEY", "OTHER"];
const STATUSES = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "APPROVED_WITH_COMMENTS", "REJECTED", "SUPERSEDED"];

export default function DrawingsPage() {
  const { project } = useProject();
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const [form, setForm] = useState({
    drawingNo: "", title: "", discipline: "ARCHITECTURAL", revision: "A",
    drawingDate: "", status: "DRAFT",
  });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!project) return;
    setLoading(true);
    const url = `/api/drawings?projectId=${project.id}${filter !== "ALL" ? `&discipline=${filter}` : ""}`;
    const r = await fetch(url);
    const d = await r.json();
    setDrawings(d.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [project, filter]);

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    await fetch("/api/drawings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, ...form }),
    });
    setSaving(false);
    setAddModal(false);
    setForm({ drawingNo: "", title: "", discipline: "ARCHITECTURAL", revision: "A", drawingDate: "", status: "DRAFT" });
    load();
  };

  const statusColor = (status: string) => {
    const map: Record<string, string> = {
      APPROVED: "text-green-700", REJECTED: "text-red-700",
      DRAFT: "text-gray-500", SUBMITTED: "text-blue-700",
      UNDER_REVIEW: "text-yellow-700", SUPERSEDED: "text-gray-400",
    };
    return map[status] || "text-gray-600";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Drawing Register</h1>
          <p className="text-sm text-gray-500">{drawings.length} drawings · {project?.name}</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)}>Register Drawing</Button>
      </div>

      {/* Discipline filters */}
      <div className="flex gap-2 flex-wrap">
        {["ALL", ...DISCIPLINES.slice(0, 8)].map((d) => (
          <button key={d} onClick={() => setFilter(d)}
            className={`px-3 py-1.5 text-xs rounded-full font-medium transition-colors ${filter === d ? "bg-[#1E3A5F] text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            {d}
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {["APPROVED", "SUBMITTED", "UNDER_REVIEW", "REJECTED", "DRAFT"].map((s) => (
          <div key={s} className="bg-white border border-gray-200 rounded-xl p-3 text-center">
            <div className="text-xs text-gray-500">{s.replace(/_/g, " ")}</div>
            <div className={`text-xl font-bold mt-1 ${statusColor(s)}`}>
              {drawings.filter((d) => d.status === s).length}
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Drawing No.</Th>
                <Th>Title</Th>
                <Th>Discipline</Th>
                <Th>Revision</Th>
                <Th>Date</Th>
                <Th>Status</Th>
                <Th>Revisions</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td className="text-center py-8" colSpan={7}>Loading…</Td></Tr>
              ) : drawings.length === 0 ? (
                <Tr><Td className="text-center py-10 text-gray-400" colSpan={7}>No drawings registered.</Td></Tr>
              ) : drawings.map((d) => (
                <Tr key={d.id}>
                  <Td className="font-mono text-xs font-medium text-[#1E3A5F]">{d.drawingNo}</Td>
                  <Td className="max-w-xs">
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="text-gray-400 flex-shrink-0" />
                      <span className="truncate text-gray-800">{d.title}</span>
                    </div>
                  </Td>
                  <Td>
                    <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                      {d.discipline}
                    </span>
                  </Td>
                  <Td>
                    <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-mono">
                      Rev {d.revision}
                    </span>
                  </Td>
                  <Td className="text-xs">{d.drawingDate ? formatDate(d.drawingDate) : "—"}</Td>
                  <Td>{statusBadge(d.status)}</Td>
                  <Td>
                    <span className="text-xs text-gray-500">{d.revisions.length} rev(s)</span>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Register Drawing" size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Register</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Input label="Drawing No." value={form.drawingNo} onChange={(e) => setForm({ ...form, drawingNo: e.target.value })} required />
          <Input label="Revision" value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} />
          <div className="col-span-2">
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <Select label="Discipline" value={form.discipline} onChange={(e) => setForm({ ...form, discipline: e.target.value })}
            options={DISCIPLINES.map((d) => ({ value: d, label: d }))} />
          <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))} />
          <div className="col-span-2">
            <Input label="Drawing Date" type="date" value={form.drawingDate} onChange={(e) => setForm({ ...form, drawingDate: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
