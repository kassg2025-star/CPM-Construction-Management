"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import { Plus, Edit2, Trash2 } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, LineChart, Line,
} from "recharts";

interface CashFlowPeriod {
  id: string; label: string; periodDate: string;
  plannedInflow: number; actualInflow: number;
  plannedCost: number; actualCost: number;
  cumulativePlannedInflow: number; cumulativeActualInflow: number;
  notes?: string;
}

const emptyForm = () => ({
  periodDate: "", label: "",
  plannedInflow: "", actualInflow: "",
  plannedCost: "", actualCost: "",
  cumulativePlannedInflow: "", cumulativeActualInflow: "",
  notes: "",
});

export default function CashFlowPage() {
  const { project } = useProject();
  const [rows, setRows]         = useState<CashFlowPeriod[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<CashFlowPeriod | null>(null);
  const [form, setForm]         = useState(emptyForm());
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/cashflow?projectId=${project.id}`);
    const d = await r.json();
    setRows(d.data || []);
    setLoading(false);
  }, [project]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (p: CashFlowPeriod) => {
    setSelected(p);
    setForm({
      periodDate: p.periodDate?.split("T")[0] || "",
      label: p.label,
      plannedInflow:           String(p.plannedInflow),
      actualInflow:            String(p.actualInflow),
      plannedCost:             String(p.plannedCost),
      actualCost:              String(p.actualCost),
      cumulativePlannedInflow: String(p.cumulativePlannedInflow),
      cumulativeActualInflow:  String(p.cumulativeActualInflow),
      notes: p.notes || "",
    });
    setModal("edit");
  };

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const payload = {
      projectId: project.id,
      periodDate: form.periodDate,
      label: form.label,
      plannedInflow:           parseFloat(form.plannedInflow)           || 0,
      actualInflow:            parseFloat(form.actualInflow)            || 0,
      plannedCost:             parseFloat(form.plannedCost)             || 0,
      actualCost:              parseFloat(form.actualCost)              || 0,
      cumulativePlannedInflow: parseFloat(form.cumulativePlannedInflow) || 0,
      cumulativeActualInflow:  parseFloat(form.cumulativeActualInflow)  || 0,
      notes: form.notes,
    };
    const url    = modal === "edit" ? `/api/cashflow/${selected!.id}` : "/api/cashflow";
    const method = modal === "edit" ? "PATCH" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); setModal(null); load();
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/cashflow/${selected.id}`, { method: "DELETE" });
    setSaving(false); setModal(null); load();
  };

  const f = (key: string) => ({
    value: (form as Record<string, string>)[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  const totalPlannedInflow = rows.reduce((s, r) => s + r.plannedInflow, 0);
  const totalActualInflow  = rows.reduce((s, r) => s + r.actualInflow, 0);
  const totalPlannedCost   = rows.reduce((s, r) => s + r.plannedCost, 0);
  const totalActualCost    = rows.reduce((s, r) => s + r.actualCost, 0);

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Cash Flow</h1>
          <p className="text-sm text-gray-500">{rows.length} period{rows.length !== 1 ? "s" : ""} &middot; {project.name}</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => { setForm(emptyForm()); setModal("add"); }}>Add Period</Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Planned Inflow",  value: formatCurrency(totalPlannedInflow), color: "bg-[#1E3A5F] text-white" },
          { label: "Actual Inflow",   value: formatCurrency(totalActualInflow),  color: "bg-green-600 text-white" },
          { label: "Planned Cost",    value: formatCurrency(totalPlannedCost),   color: "bg-orange-500 text-white" },
          { label: "Actual Cost",     value: formatCurrency(totalActualCost),    color: totalActualCost > totalPlannedCost ? "bg-red-600 text-white" : "bg-teal-600 text-white" },
        ].map(c => (
          <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
            <div className="text-xs font-medium opacity-70">{c.label}</div>
            <div className="text-xl font-bold mt-0.5">{c.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Monthly Inflow — Planned vs Actual</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="plannedInflow" name="Planned" fill="#1E3A5F" radius={[3,3,0,0]} />
                  <Bar dataKey="actualInflow"  name="Actual"  fill="#E8740C" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Cumulative Cash Flow</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  <Line type="monotone" dataKey="cumulativePlannedInflow" name="Planned (cum.)" stroke="#1E3A5F" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="cumulativeActualInflow"  name="Actual (cum.)"  stroke="#E8740C" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Period</Th><Th>Planned Inflow</Th><Th>Actual Inflow</Th>
                <Th>Planned Cost</Th><Th>Actual Cost</Th>
                <Th>Cum. Planned</Th><Th>Cum. Actual</Th><Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading
                ? <Tr><Td colSpan={8} className="text-center py-8 text-gray-400">Loading…</Td></Tr>
                : rows.length === 0
                ? <Tr><Td colSpan={8} className="text-center py-10 text-gray-400">No cash flow periods yet. Click &ldquo;Add Period&rdquo; to start.</Td></Tr>
                : rows.map(p => (
                  <Tr key={p.id}>
                    <Td className="font-semibold text-sm text-[#1E3A5F]">{p.label}</Td>
                    <Td className="text-xs font-mono">{formatCurrency(p.plannedInflow)}</Td>
                    <Td className={`text-xs font-mono ${p.actualInflow > 0 ? "text-green-700 font-semibold" : "text-gray-400"}`}>
                      {p.actualInflow > 0 ? formatCurrency(p.actualInflow) : "—"}
                    </Td>
                    <Td className="text-xs font-mono">{formatCurrency(p.plannedCost)}</Td>
                    <Td className={`text-xs font-mono ${p.actualCost > p.plannedCost ? "text-red-600" : "text-gray-700"}`}>
                      {p.actualCost > 0 ? formatCurrency(p.actualCost) : "—"}
                    </Td>
                    <Td className="text-xs font-mono">{formatCurrency(p.cumulativePlannedInflow)}</Td>
                    <Td className="text-xs font-mono">{p.cumulativeActualInflow > 0 ? formatCurrency(p.cumulativeActualInflow) : "—"}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(p)} className="p-1 text-gray-400 hover:text-[#E8740C] rounded"><Edit2 size={13} /></button>
                        <button onClick={() => { setSelected(p); setModal("delete"); }} className="p-1 text-gray-400 hover:text-red-600 rounded"><Trash2 size={13} /></button>
                      </div>
                    </Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modal === "add" || modal === "edit"} onClose={() => setModal(null)}
        title={modal === "edit" ? `Edit Period — ${selected?.label}` : "Add Cash Flow Period"} size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={handleSave} loading={saving}>{modal === "edit" ? "Save" : "Add Period"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Period Date (1st of month)" type="date" required {...f("periodDate")} />
          <Input label="Label (e.g. Jan 2025)" required {...f("label")} placeholder="Jan 2025" />
          <Input label="Planned Inflow" type="number" {...f("plannedInflow")} />
          <Input label="Actual Inflow"  type="number" {...f("actualInflow")} />
          <Input label="Planned Cost"   type="number" {...f("plannedCost")} />
          <Input label="Actual Cost"    type="number" {...f("actualCost")} />
          <Input label="Cumulative Planned" type="number" {...f("cumulativePlannedInflow")} />
          <Input label="Cumulative Actual"  type="number" {...f("cumulativeActualInflow")} />
          <Textarea label="Notes" className="col-span-2" rows={2} {...f("notes") as any} />
        </div>
      </Modal>

      <Modal open={modal === "delete"} onClose={() => setModal(null)} title="Delete Period" size="sm"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={saving}>Delete</Button></>}>
        <p className="text-sm text-gray-700">Delete period <strong>{selected?.label}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
}
