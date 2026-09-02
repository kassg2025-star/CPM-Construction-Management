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

interface Claim {
  id: string; claimNo: string; title: string; description?: string;
  claimType: string; category: string; amountClaimed: number; amountSettled: number;
  submittedDate: string; resolvedDate?: string | null; status: string; notes?: string;
}

const CLAIM_TYPES = ["CONTRACTOR","EMPLOYER"];
const CATEGORIES  = ["EXTENSION","ADDITIONAL_COST","BOTH","OTHER"];
const STATUSES    = ["SUBMITTED","UNDER_REVIEW","NEGOTIATING","SETTLED","REJECTED","ESCALATED"];

const emptyForm = () => ({
  claimNo: "", title: "", description: "", claimType: "CONTRACTOR",
  category: "EXTENSION", amountClaimed: "", amountSettled: "",
  submittedDate: new Date().toISOString().split("T")[0],
  resolvedDate: "", status: "SUBMITTED", notes: "",
});

export default function ClaimsPage() {
  const { project } = useProject();
  const [rows, setRows]         = useState<Claim[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<Claim | null>(null);
  const [form, setForm]         = useState(emptyForm());
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/claims?projectId=${project.id}`);
    const d = await r.json();
    setRows(d.data || []);
    setLoading(false);
  }, [project]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (c: Claim) => {
    setSelected(c);
    setForm({
      claimNo: c.claimNo, title: c.title, description: c.description || "",
      claimType: c.claimType, category: c.category,
      amountClaimed: String(c.amountClaimed), amountSettled: String(c.amountSettled),
      submittedDate: c.submittedDate?.split("T")[0] || "",
      resolvedDate:  c.resolvedDate?.split("T")[0]  || "",
      status: c.status, notes: c.notes || "",
    });
    setModal("edit");
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const payload = {
      ...form, projectId: project.id,
      amountClaimed:  parseFloat(form.amountClaimed)  || 0,
      amountSettled:  parseFloat(form.amountSettled)  || 0,
      resolvedDate: form.resolvedDate || null,
    };
    const url    = modal === "edit" ? `/api/claims/${selected!.id}` : "/api/claims";
    const method = modal === "edit" ? "PATCH" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); setModal(null); load();
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/claims/${selected.id}`, { method: "DELETE" });
    setSaving(false); setModal(null); load();
  };

  const f = (key: string) => ({
    value: (form as Record<string, string>)[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  const totalClaimed  = rows.reduce((s, r) => s + r.amountClaimed, 0);
  const totalSettled  = rows.filter(r => r.status === "SETTLED").reduce((s, r) => s + r.amountSettled, 0);

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Claims Register</h1>
          <p className="text-sm text-gray-500">
            {rows.length} claim{rows.length !== 1 ? "s" : ""} &middot;{" "}
            {formatCurrency(totalClaimed)} claimed &middot; {formatCurrency(totalSettled)} settled
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => { setForm(emptyForm()); setModal("add"); }}>Log Claim</Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Submitted",    count: rows.filter(r => r.status === "SUBMITTED").length,    color: "bg-blue-50 text-blue-700" },
          { label: "Negotiating",  count: rows.filter(r => r.status === "NEGOTIATING").length,  color: "bg-yellow-50 text-yellow-700" },
          { label: "Settled",      count: rows.filter(r => r.status === "SETTLED").length,      color: "bg-green-50 text-green-700" },
          { label: "Rejected",     count: rows.filter(r => r.status === "REJECTED").length,     color: "bg-red-50 text-red-700" },
        ].map(c => (
          <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
            <div className="text-xs font-medium opacity-70">{c.label}</div>
            <div className="text-2xl font-bold mt-0.5">{c.count}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Claim No.</Th><Th>Title</Th><Th>Type</Th><Th>Category</Th>
                <Th>Submitted</Th><Th>Amount Claimed</Th><Th>Settled</Th><Th>Status</Th><Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading
                ? <Tr><Td colSpan={9} className="text-center py-8 text-gray-400">Loading…</Td></Tr>
                : rows.length === 0
                ? <Tr><Td colSpan={9} className="text-center py-10 text-gray-400">No claims logged yet.</Td></Tr>
                : rows.map(c => (
                  <Tr key={c.id}>
                    <Td className="font-mono text-xs font-semibold text-[#1E3A5F]">{c.claimNo}</Td>
                    <Td>
                      <div className="font-medium text-sm">{c.title}</div>
                      {c.description && <div className="text-xs text-gray-400 truncate max-w-[180px]">{c.description}</div>}
                    </Td>
                    <Td>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${c.claimType === "CONTRACTOR" ? "bg-blue-100 text-blue-800" : "bg-purple-100 text-purple-800"}`}>
                        {c.claimType}
                      </span>
                    </Td>
                    <Td className="text-xs">{c.category.replace(/_/g, " ")}</Td>
                    <Td className="text-xs">{formatDate(c.submittedDate)}</Td>
                    <Td className="text-xs font-mono font-semibold">{formatCurrency(c.amountClaimed)}</Td>
                    <Td className="text-xs font-mono">
                      {c.status === "SETTLED" && c.amountSettled > 0 ? formatCurrency(c.amountSettled) : "—"}
                    </Td>
                    <Td>{statusBadge(c.status)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(c)} className="p-1 text-gray-400 hover:text-[#E8740C] rounded"><Edit2 size={13} /></button>
                        <button onClick={() => { setSelected(c); setModal("delete"); }} className="p-1 text-gray-400 hover:text-red-600 rounded"><Trash2 size={13} /></button>
                      </div>
                    </Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modal === "add" || modal === "edit"} onClose={() => setModal(null)}
        title={modal === "edit" ? `Edit Claim — ${selected?.claimNo}` : "Log Claim"} size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={handleSave} loading={saving}>{modal === "edit" ? "Save" : "Log Claim"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Claim No." required {...f("claimNo")} placeholder="CLM-001" />
          <Select label="Claim Type" options={CLAIM_TYPES.map(t => ({ value: t, label: t }))} {...f("claimType") as any} />
          <Input label="Title" required className="col-span-2" {...f("title")} />
          <Select label="Category" options={CATEGORIES.map(c => ({ value: c, label: c.replace(/_/g, " ") }))} {...f("category") as any} />
          <Select label="Status"   options={STATUSES.map(s  => ({ value: s, label: s.replace(/_/g, " ") }))} {...f("status")   as any} />
          <Input label="Submitted Date" type="date" required {...f("submittedDate")} />
          <Input label="Resolved Date"  type="date" {...f("resolvedDate")} />
          <Input label="Amount Claimed (USD)" type="number" {...f("amountClaimed")} />
          <Input label="Amount Settled (USD)" type="number" {...f("amountSettled")} />
          <Textarea label="Description" className="col-span-2" rows={2} {...f("description") as any} />
          <Textarea label="Notes"       className="col-span-2" rows={2} {...f("notes") as any} />
        </div>
      </Modal>

      <Modal open={modal === "delete"} onClose={() => setModal(null)} title="Delete Claim" size="sm"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={saving}>Delete</Button></>}>
        <p className="text-sm text-gray-700">Delete claim <strong>{selected?.claimNo} — {selected?.title}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
}
