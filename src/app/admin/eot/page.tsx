"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Plus, Edit2, Trash2, Clock } from "lucide-react";

interface EOT {
  id: string; eotNo: string; title: string; description?: string;
  category: string; impactDays: number; grantedDays: number;
  submittedDate: string; approvedDate?: string | null;
  status: string; notes?: string;
}

const CATEGORIES = ["EMPLOYER","FORCE_MAJEURE","WEATHER","VARIATION","OTHER"];
const STATUSES   = ["SUBMITTED","UNDER_REVIEW","APPROVED","PARTIALLY_APPROVED","REJECTED"];

const emptyForm = () => ({
  eotNo: "", title: "", description: "", category: "EMPLOYER",
  impactDays: "", grantedDays: "", status: "SUBMITTED",
  submittedDate: new Date().toISOString().split("T")[0], approvedDate: "", notes: "",
});

export default function EOTPage() {
  const { project } = useProject();
  const [rows, setRows]         = useState<EOT[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<EOT | null>(null);
  const [form, setForm]         = useState(emptyForm());
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/eot?projectId=${project.id}`);
    const d = await r.json();
    setRows(d.data || []);
    setLoading(false);
  }, [project]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (e: EOT) => {
    setSelected(e);
    setForm({
      eotNo: e.eotNo, title: e.title, description: e.description || "",
      category: e.category, impactDays: String(e.impactDays), grantedDays: String(e.grantedDays),
      status: e.status, submittedDate: e.submittedDate?.split("T")[0] || "",
      approvedDate: e.approvedDate?.split("T")[0] || "", notes: e.notes || "",
    });
    setModal("edit");
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const payload = { ...form, projectId: project.id,
      impactDays: parseInt(form.impactDays) || 0,
      grantedDays: parseInt(form.grantedDays) || 0,
      approvedDate: form.approvedDate || null,
    };
    const url    = modal === "edit" ? `/api/eot/${selected!.id}` : "/api/eot";
    const method = modal === "edit" ? "PATCH" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); setModal(null); load();
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/eot/${selected.id}`, { method: "DELETE" });
    setSaving(false); setModal(null); load();
  };

  const f = (key: string) => ({
    value: (form as Record<string, string>)[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  const totalImpact  = rows.reduce((s, r) => s + r.impactDays, 0);
  const totalGranted = rows.filter(r => r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED")
                           .reduce((s, r) => s + r.grantedDays, 0);

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Extension of Time (EOT)</h1>
          <p className="text-sm text-gray-500">
            {rows.length} event{rows.length !== 1 ? "s" : ""} &middot;{" "}
            {totalImpact} days claimed &middot; {totalGranted} days granted
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => { setForm(emptyForm()); setModal("add"); }}>Add EOT</Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Claimed", value: `${totalImpact} days`, color: "bg-blue-50 text-blue-700" },
          { label: "Total Granted", value: `${totalGranted} days`, color: "bg-green-50 text-green-700" },
          { label: "Pending",       value: rows.filter(r => r.status === "SUBMITTED" || r.status === "UNDER_REVIEW").length, color: "bg-yellow-50 text-yellow-700" },
          { label: "Rejected",      value: rows.filter(r => r.status === "REJECTED").length, color: "bg-red-50 text-red-700" },
        ].map(c => (
          <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
            <div className="text-xs font-medium opacity-70">{c.label}</div>
            <div className="text-2xl font-bold mt-0.5">{c.value}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr><Th>EOT No.</Th><Th>Title</Th><Th>Category</Th><Th>Submitted</Th><Th>Impact</Th><Th>Granted</Th><Th>Status</Th><Th>Actions</Th></tr>
            </Thead>
            <Tbody>
              {loading
                ? <Tr><Td colSpan={8} className="text-center py-8 text-gray-400">Loading…</Td></Tr>
                : rows.length === 0
                ? <Tr><Td colSpan={8} className="text-center py-10 text-gray-400">No EOT events yet.</Td></Tr>
                : rows.map(e => (
                  <Tr key={e.id}>
                    <Td className="font-mono text-xs font-semibold text-[#1E3A5F]">{e.eotNo}</Td>
                    <Td>
                      <div className="font-medium text-sm">{e.title}</div>
                      {e.description && <div className="text-xs text-gray-400 truncate max-w-[180px]">{e.description}</div>}
                    </Td>
                    <Td className="text-xs">{e.category.replace(/_/g, " ")}</Td>
                    <Td className="text-xs">{formatDate(e.submittedDate)}</Td>
                    <Td>
                      <span className="flex items-center gap-1 text-xs text-gray-700">
                        <Clock size={11} />{e.impactDays}d
                      </span>
                    </Td>
                    <Td>
                      <span className={`text-xs font-semibold ${e.grantedDays > 0 ? "text-green-600" : "text-gray-400"}`}>
                        {e.grantedDays > 0 ? `${e.grantedDays}d` : "—"}
                      </span>
                    </Td>
                    <Td>{statusBadge(e.status)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(e)} className="p-1 text-gray-400 hover:text-[#E8740C] rounded"><Edit2 size={13} /></button>
                        <button onClick={() => { setSelected(e); setModal("delete"); }} className="p-1 text-gray-400 hover:text-red-600 rounded"><Trash2 size={13} /></button>
                      </div>
                    </Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modal === "add" || modal === "edit"} onClose={() => setModal(null)}
        title={modal === "edit" ? `Edit EOT — ${selected?.eotNo}` : "Add EOT Event"} size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={handleSave} loading={saving}>{modal === "edit" ? "Save" : "Add EOT"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Input label="EOT No." required {...f("eotNo")} placeholder="EOT-001" />
          <Select label="Category" options={CATEGORIES.map(c => ({ value: c, label: c.replace(/_/g, " ") }))} {...f("category") as any} />
          <Input label="Title" required className="col-span-2" {...f("title")} />
          <Input label="Submitted Date" type="date" required {...f("submittedDate")} />
          <Input label="Approved Date" type="date" {...f("approvedDate")} />
          <Input label="Impact (days)" type="number" required {...f("impactDays")} />
          <Input label="Granted (days)" type="number" {...f("grantedDays")} />
          <Select label="Status" className="col-span-2" options={STATUSES.map(s => ({ value: s, label: s.replace(/_/g, " ") }))} {...f("status") as any} />
          <Textarea label="Notes" className="col-span-2" rows={2} {...f("notes") as any} />
        </div>
      </Modal>

      <Modal open={modal === "delete"} onClose={() => setModal(null)} title="Delete EOT Event" size="sm"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={saving}>Delete</Button></>}>
        <p className="text-sm text-gray-700">Delete <strong>{selected?.eotNo} — {selected?.title}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
}
