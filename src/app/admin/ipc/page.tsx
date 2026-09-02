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
import { Plus, Edit2, Trash2, FileText } from "lucide-react";

interface IPC {
  id: string; ipcNo: number; periodFrom: string; periodTo: string;
  submittedDate: string; certifiedDate?: string | null; paidDate?: string | null;
  grossValuation: number; previousCertified: number; thisCertificate: number;
  retentionHeld: number; advanceRecovery: number; netPayable: number;
  amountPaid: number; status: string; notes?: string;
}

const STATUSES = ["DRAFT","SUBMITTED","CERTIFIED","PAID","DISPUTED"];

const emptyForm = (nextNo: number) => ({
  ipcNo: String(nextNo), periodFrom: "", periodTo: "",
  submittedDate: new Date().toISOString().split("T")[0],
  certifiedDate: "", paidDate: "",
  grossValuation: "", previousCertified: "", thisCertificate: "",
  retentionHeld: "", advanceRecovery: "", netPayable: "", amountPaid: "",
  status: "DRAFT", notes: "",
});

export default function IPCPage() {
  const { project } = useProject();
  const [rows, setRows]         = useState<IPC[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "delete" | null>(null);
  const [selected, setSelected] = useState<IPC | null>(null);
  const [form, setForm]         = useState(emptyForm(1));
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/ipc?projectId=${project.id}`);
    const d = await r.json();
    setRows(d.data || []);
    setLoading(false);
  }, [project]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(emptyForm((rows.length > 0 ? Math.max(...rows.map(r => r.ipcNo)) : 0) + 1)); setModal("add"); };
  const openEdit = (ipc: IPC) => {
    setSelected(ipc);
    setForm({
      ipcNo: String(ipc.ipcNo),
      periodFrom: ipc.periodFrom?.split("T")[0] || "",
      periodTo:   ipc.periodTo?.split("T")[0]   || "",
      submittedDate: ipc.submittedDate?.split("T")[0] || "",
      certifiedDate: ipc.certifiedDate?.split("T")[0] || "",
      paidDate:      ipc.paidDate?.split("T")[0]      || "",
      grossValuation:    String(ipc.grossValuation),
      previousCertified: String(ipc.previousCertified),
      thisCertificate:   String(ipc.thisCertificate),
      retentionHeld:     String(ipc.retentionHeld),
      advanceRecovery:   String(ipc.advanceRecovery),
      netPayable:        String(ipc.netPayable),
      amountPaid:        String(ipc.amountPaid),
      status: ipc.status, notes: ipc.notes || "",
    });
    setModal("edit");
  };

  // Auto-calculate thisCertificate and netPayable from inputs
  const gross    = parseFloat(form.grossValuation)    || 0;
  const prev          = parseFloat(form.previousCertified) || 0;
  const ret           = parseFloat(form.retentionHeld)     || 0;
  const adv           = parseFloat(form.advanceRecovery)   || 0;

  // Calculated fallback values shown as placeholders when fields are empty
  const thisertCalc   = gross - prev;
  const netCalc       = thisertCalc - ret - adv;

  const handleSave = async () => {
    if (!project) return;
    setSaving(true);
    const payload = {
      projectId: project.id,
      ipcNo: parseInt(form.ipcNo),
      periodFrom:    form.periodFrom,    periodTo:      form.periodTo,
      submittedDate: form.submittedDate,
      certifiedDate: form.certifiedDate || null,
      paidDate:      form.paidDate      || null,
      grossValuation:    gross,
      previousCertified: prev,
      thisCertificate:   parseFloat(form.thisCertificate) || thisertCalc,
      retentionHeld: ret, advanceRecovery: adv,
      netPayable:    parseFloat(form.netPayable) || netCalc,
      amountPaid:    parseFloat(form.amountPaid) || 0,
      status: form.status, notes: form.notes,
    };
    const url    = modal === "edit" ? `/api/ipc/${selected!.id}` : "/api/ipc";
    const method = modal === "edit" ? "PATCH" : "POST";
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false); setModal(null); load();
  };

  const handleDelete = async () => {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/ipc/${selected.id}`, { method: "DELETE" });
    setSaving(false); setModal(null); load();
  };

  const f = (key: string) => ({
    value: (form as Record<string, string>)[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  const totalCertified = rows.filter(r => r.status === "CERTIFIED" || r.status === "PAID").reduce((s, r) => s + r.thisCertificate, 0);
  const totalPaid      = rows.filter(r => r.status === "PAID").reduce((s, r) => s + r.amountPaid, 0);
  const outstanding    = totalCertified - totalPaid;

  if (!project) return <div className="text-gray-400 py-12 text-center">No project selected.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">IPC / Payment Certificates</h1>
          <p className="text-sm text-gray-500">{rows.length} certificate{rows.length !== 1 ? "s" : ""}</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={openAdd}>New IPC</Button>
      </div>

      {/* Financial summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "Total Certified", value: formatCurrency(totalCertified), color: "bg-[#1E3A5F] text-white" },
          { label: "Total Paid",      value: formatCurrency(totalPaid),      color: "bg-green-600 text-white" },
          { label: "Outstanding",     value: formatCurrency(outstanding),    color: outstanding > 0 ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-700" },
        ].map(c => (
          <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
            <div className="text-xs font-medium opacity-70">{c.label}</div>
            <div className="text-xl font-bold mt-0.5">{c.value}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>IPC No.</Th><Th>Period</Th><Th>Submitted</Th><Th>Gross Val.</Th>
                <Th>This Cert.</Th><Th>Net Payable</Th><Th>Paid</Th><Th>Status</Th><Th>Actions</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading
                ? <Tr><Td colSpan={9} className="text-center py-8 text-gray-400">Loading…</Td></Tr>
                : rows.length === 0
                ? <Tr><Td colSpan={9} className="text-center py-10 text-gray-400">No payment certificates yet.</Td></Tr>
                : rows.map(ipc => (
                  <Tr key={ipc.id}>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <FileText size={13} className="text-[#1E3A5F]" />
                        <span className="font-mono text-xs font-semibold text-[#1E3A5F]">IPC #{ipc.ipcNo}</span>
                      </div>
                    </Td>
                    <Td className="text-xs">{formatDate(ipc.periodFrom)} — {formatDate(ipc.periodTo)}</Td>
                    <Td className="text-xs">{formatDate(ipc.submittedDate)}</Td>
                    <Td className="text-xs font-mono">{formatCurrency(ipc.grossValuation)}</Td>
                    <Td className="text-xs font-mono font-semibold">{formatCurrency(ipc.thisCertificate)}</Td>
                    <Td className="text-xs font-mono text-[#1E3A5F] font-semibold">{formatCurrency(ipc.netPayable)}</Td>
                    <Td className="text-xs font-mono">{ipc.amountPaid > 0 ? formatCurrency(ipc.amountPaid) : "—"}</Td>
                    <Td>{statusBadge(ipc.status)}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(ipc)} className="p-1 text-gray-400 hover:text-[#E8740C] rounded"><Edit2 size={13} /></button>
                        <button onClick={() => { setSelected(ipc); setModal("delete"); }} className="p-1 text-gray-400 hover:text-red-600 rounded"><Trash2 size={13} /></button>
                      </div>
                    </Td>
                  </Tr>
                ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modal === "add" || modal === "edit"} onClose={() => setModal(null)}
        title={modal === "edit" ? `Edit IPC #${selected?.ipcNo}` : "New Payment Certificate"} size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button onClick={handleSave} loading={saving}>{modal === "edit" ? "Save" : "Create IPC"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Input label="IPC No." type="number" required {...f("ipcNo")} />
          <Select label="Status" options={STATUSES.map(s => ({ value: s, label: s }))} {...f("status") as any} />
          <Input label="Period From" type="date" required {...f("periodFrom")} />
          <Input label="Period To"   type="date" required {...f("periodTo")} />
          <Input label="Submitted Date" type="date" required {...f("submittedDate")} />
          <Input label="Certified Date" type="date" {...f("certifiedDate")} />
          <Input label="Paid Date"      type="date" {...f("paidDate")} />
          <div />
          <Input label="Gross Valuation (cumulative)" type="number" required {...f("grossValuation")} />
          <Input label="Previous Certified" type="number" {...f("previousCertified")} />
          <Input label="This Certificate (auto)" type="number" {...f("thisCertificate")}
            placeholder={String(thisertCalc.toFixed(2))} />
          <Input label="Retention Held" type="number" {...f("retentionHeld")} />
          <Input label="Advance Recovery" type="number" {...f("advanceRecovery")} />
          <Input label="Net Payable (auto)" type="number" {...f("netPayable")}
            placeholder={String(netCalc.toFixed(2))} />
          <Input label="Amount Paid" type="number" {...f("amountPaid")} />
          <Textarea label="Notes" className="col-span-2" rows={2} {...f("notes") as any} />
        </div>
      </Modal>

      <Modal open={modal === "delete"} onClose={() => setModal(null)} title="Delete IPC" size="sm"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={saving}>Delete</Button></>}>
        <p className="text-sm text-gray-700">Delete <strong>IPC #{selected?.ipcNo}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
}
