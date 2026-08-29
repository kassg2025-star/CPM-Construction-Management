"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { formatCurrency, formatDate } from "@/lib/utils";
import { FileText, Save } from "lucide-react";

export default function ContractPage() {
  const { project } = useProject();
  const [contract, setContract] = useState<Record<string, unknown> | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ contractNumber: "", contractType: "LUMP_SUM", originalValue: "", vat: "5", retentionPercent: "5", advancePayment: "0" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/project/${project.id}`)
      .then((r) => r.json())
      .then((d) => {
        const c = d.data?.contract;
        setContract(c || null);
        if (c) setForm({ contractNumber: String(c.contractNumber || ""), contractType: String(c.contractType || "LUMP_SUM"), originalValue: String(c.originalValue || ""), vat: String(c.vat || "5"), retentionPercent: String(c.retentionPercent || "5"), advancePayment: String(c.advancePayment || "0") });
      });
  }, [project]);

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const origVal = parseFloat(form.originalValue || "0");
    const vatPct = parseFloat(form.vat || "0");
    await fetch("/api/contract", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, ...form, originalValue: origVal, vat: vatPct, valueIncludingVat: origVal * (1 + vatPct / 100), retentionPercent: parseFloat(form.retentionPercent), advancePayment: parseFloat(form.advancePayment), startDate: project.startDate, completionDate: project.completionDate }),
    });
    setSaving(false);
    setEditing(false);
  };

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Contract Management</h1>
        {editing ? (
          <div className="flex gap-2"><Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button><Button leftIcon={<Save size={14} />} onClick={handleSave} loading={saving}>Save</Button></div>
        ) : (<Button variant="outline" onClick={() => setEditing(true)}>Edit Contract</Button>)}
      </div>
      <Card>
        <CardHeader><CardTitle>Contract Details</CardTitle></CardHeader>
        <CardContent>
          {!contract && !editing ? (
            <div className="text-center py-8 text-gray-400">
              <FileText size={40} className="mx-auto mb-3 opacity-50" />
              <p>No contract entered yet.</p>
              <Button className="mt-3" onClick={() => setEditing(true)}>Enter Contract</Button>
            </div>
          ) : editing ? (
            <div className="grid grid-cols-2 gap-4">
              <Input label="Contract Number" value={form.contractNumber} onChange={(e) => setForm({ ...form, contractNumber: e.target.value })} />
              <Select label="Contract Type" value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} options={[{ value: "LUMP_SUM", label: "Lump Sum" }, { value: "REMEASURABLE", label: "Remeasurable" }, { value: "COST_PLUS", label: "Cost Plus" }]} />
              <Input label="Original Contract Value (USD)" type="number" value={form.originalValue} onChange={(e) => setForm({ ...form, originalValue: e.target.value })} />
              <Input label="VAT %" type="number" value={form.vat} onChange={(e) => setForm({ ...form, vat: e.target.value })} />
              <Input label="Retention %" type="number" value={form.retentionPercent} onChange={(e) => setForm({ ...form, retentionPercent: e.target.value })} />
              <Input label="Advance Payment (USD)" type="number" value={form.advancePayment} onChange={(e) => setForm({ ...form, advancePayment: e.target.value })} />
            </div>
          ) : contract ? (
            <div className="grid grid-cols-2 gap-6 text-sm">
              {[
                { label: "Contract No.", value: String(contract.contractNumber || "—") },
                { label: "Contract Type", value: String(contract.contractType || "—") },
                { label: "Original Value", value: formatCurrency(Number(contract.originalValue) || 0) },
                { label: "VAT", value: `${contract.vat || 0}%` },
                { label: "Value incl. VAT", value: formatCurrency(Number(contract.valueIncludingVat) || 0) },
                { label: "Retention", value: `${contract.retentionPercent || 5}%` },
                { label: "Advance Payment", value: formatCurrency(Number(contract.advancePayment) || 0) },
                { label: "Start Date", value: formatDate(String(contract.startDate || "")) },
                { label: "Completion Date", value: formatDate(String(contract.completionDate || "")) },
              ].map((f) => (
                <div key={f.label}><div className="text-xs text-gray-500">{f.label}</div><div className="font-semibold text-gray-900 mt-0.5">{f.value}</div></div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
