"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Plus, Edit2, Trash2 } from "lucide-react";

interface Variation {
  id: string; variationNo: string; title: string; description?: string;
  category: string; submittedDate: string; approvedDate?: string | null;
  originalAmount: number; approvedAmount: number; status: string;
  submittedBy?: string; approvedBy?: string; notes?: string;
}

const CATEGORIES = ["SCOPE","DESIGN","EMPLOYER","UNFORESEEN","PROVISIONAL"];
const STATUSES   = ["SUBMITTED","UNDER_REVIEW","APPROVED","REJECTED","WITHDRAWN"];

const emptyForm = () => ({
  variationNo: "", title: "", description: "", category: "SCOPE",
  submittedDate: new Date().toISOString().split("T")[0],
  approvedDate: "", originalAmount: "", approvedAmount: "", status: "SUBMITTED",
  submittedBy: "", approvedBy: "", notes: "",
});

export default function VariationsPage() {
  const { project } = useProject();
  const [rows, setRows]         = useState<Variation[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<Variation | null>(null);
  const [form, setForm]         = useState(emptyForm());
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/variations?projectId=${project.id}`);
    const d = await r.json();
    setRows(d.data || []);
    setLoading(false);
  }, [project]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(emptyForm()); setModal("add"); };
  const openEdit = (v: Variation) => {
    setSelected(v);
    setForm({
      variationNo: v.variationNo, title: v.title, description: v.description || "",
      category: v.category, submittedDate: v.submittedDate?.split("T")[0] || "",
      approvedDate: v.approvedDate?.split("T")[0] || "",
      originalAmount: String(v.originalAmount), approvedAmount: String(v.approvedAmount),
      status: v.status, submittedBy: v.submittedBy || "",
      approvedBy: v.approvedBy || "", notes: v.notes || "",
    });
    setModal("edit");
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const payload = {
      ...form,
      projectId: project.id,
      originalAmount: parseFloat(form.originalAmount) || 0,
      approvedAmount: parseFloat(form.approvedAmount) || 0,
      approvedDate: form.approvedDate || null,
    };
    const url    = modal === "edit" ? `/api/variations/${selected!.id}` : "/api/variations";
    const method = modal === "edit" ? "PATCH" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); setModal(null); load();
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/variations/${selected.id}`, { method: "DELETE" });
    setSaving(false); setModal(null); load();
  };

  const f = (key: string) => ({
    value: (form as Record<string, string>)[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  // Summary totals
  const totalOriginal  = rows.reduce((s, r) => s + r.originalAmount, 0);
  const totalApproved  = rows.filter(r => r.status === "APPROVED").reduce((s, r) => s + r.approvedAmount, 0);

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Variations / Change Orders</h1>
          <p className="text-sm text-gray-500">
            {rows.length} variation{rows.length !== 1 ? "s" : ""} &middot;{" "}
            Approved: {formatCurrency(totalApproved)} of {formatCurrency(totalOriginal)} submitted
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={openAdd}>Add Variation</Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Submitted",     count: rows.filter(r => r.status === "SUBMITTED").length,     color: "text-blue-700 bg-blue-50" },
          { label: "Under Review",  count: rows.filter(r => r.status === "UNDER_REVIEW").length,  color: "text-yellow-700 bg-yellow-50" },
          { label: "Approved",      count: rows.filter(r => r.status === "APPROVED").length,      color: "text-green-700 bg-green-50" },
          { label: "Rejected",      count: rows.filter(r => r.status === "REJECTED").length,      color: "text-red-700 bg-red-50" },
        ].map(c => (
          <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
            <div className="text-xs font-medium opacity-70">{c.label}</div>
            <div className="text-2xl font-bold mt-0.5">{c.count}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Var. No.</Th><Th>Title</Th><Th>Category</Th>
                <Th>Submitted</Th><Th>Original Amt</Th><Th>Approved Amt</Th>
                <Th>Status</Th><Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading
                ? <Tr><Td colSpan={8} className="text-center py-8 text-gray-400">Loading…</Td></Tr>
                : rows.length === 0
                ? <Tr><Td colSpan={8} className="text-center py-10 text-gray-400">No variations yet. Click &ldquo;Add Variation&rdquo; to start.</Td></Tr>
                : rows.map(v => (
                  <Tr key={v.id}>
                    <Td className="font-mono text-xs text-[#1E3A5F] font-semibold">{v.variationNo}</Td>
                    <Td>
                      <div className="font-medium text-sm text-gray-900">{v.title}</div>
                      {v.description && <div className="text-xs text-gray-400 truncate max-w-[200px]">{v.description}</div>}
                    </Td>
                    <Td className="text-xs text-gray-600">{v.category.replace("_", " ")}</Td>
                    <Td className="text-xs">{formatDate(v.submittedDate)}</Td>
                    <Td className="text-xs font-mono">{formatCurrency(v.originalAmount)}</Td>
                    <Td className="text-xs font-mono">{v.approvedAmount > 0 ? formatCurrency(v.approvedAmount) : "—"}</Td>
                    <Td>{statusBadge(v.status)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(v)} className="p-1 text-gray-400 hover:text-[#E8740C] rounded"><Edit2 size={13} /></button>
                        <button onClick={() => { setSelected(v); setModal("delete"); }} className="p-1 text-gray-400 hover:text-red-600 rounded"><Trash2 size={13} /></button>
                      </div>
                    </Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      {/* Add / Edit Modal */}
      <Modal
        open={modal === "add" || modal === "edit"}
        onClose={() => setModal(null)}
        title={modal === "edit" ? `Edit Variation — ${selected?.variationNo}` : "Add Variation"}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={handleSave} loading={saving}>{modal === "edit" ? "Save Changes" : "Add Variation"}</Button></>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Input label="Variation No." required {...f("variationNo")} placeholder="VO-001" />
          <Select label="Category" options={CATEGORIES.map(c => ({ value: c, label: c.replace("_", " ") }))} {...f("category") as any} />
          <Input label="Title" required className="col-span-2" {...f("title")} />
          <Input label="Submitted Date" type="date" required {...f("submittedDate")} />
          <Input label="Approved Date" type="date" {...f("approvedDate")} />
          <Input label="Original Amount (USD)" type="number" {...f("originalAmount")} />
          <Input label="Approved Amount (USD)" type="number" {...f("approvedAmount")} />
          <Input label="Submitted By" {...f("submittedBy")} />
          <Select label="Status" options={STATUSES.map(s => ({ value: s, label: s.replace("_", " ") }))} {...f("status") as any} />
          <Textarea label="Description" className="col-span-2" rows={2} {...f("description") as any} />
          <Textarea label="Notes" className="col-span-2" rows={2} {...f("notes") as any} />
        </div>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={modal === "delete"} onClose={() => setModal(null)} title="Delete Variation" size="sm"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={saving}>Delete</Button></>}>
        <p className="text-sm text-gray-700">Delete variation <strong>{selected?.variationNo} — {selected?.title}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
}
