"use client";
import React, { useEffect, useState, useRef } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { formatDate, formatPercent } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Plus, Upload, FileSpreadsheet, AlertTriangle, CheckCircle } from "lucide-react";

interface ProgressRecord {
  id: string; date: string; period: string;
  plannedPct: number; actualPct: number; notes?: string;
}

interface ImportPreview {
  sheetName: string;
  headerRow: number;
  totalRows: number;
  validRows: number;
  errorRows: number;
  skippedEmpty: number;
  existingCount: number;
  errors: { row: number; errors: string[] }[];
  sample: {
    date: string;
    period: string;
    plannedPct: number;
    actualPct: number;
    notes: string;
  }[];
}

export default function ProgressPage() {
  const { project } = useProject();
  const [records, setRecords] = useState<ProgressRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // record modal
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    period: "MONTHLY", plannedPct: "", actualPct: "", notes: "",
  });
  const [saving, setSaving] = useState(false);

  // import modal
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    if (!project) return;
    setLoading(true);
    const r = await fetch(`/api/progress?projectId=${project.id}`);
    const d = await r.json();
    setRecords(d.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [project]);

  // ─── record form ────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: project.id, ...form,
        plannedPct: parseFloat(form.plannedPct),
        actualPct: parseFloat(form.actualPct),
      }),
    });
    setSaving(false);
    setAddModal(false);
    setForm({ date: new Date().toISOString().split("T")[0], period: "MONTHLY", plannedPct: "", actualPct: "", notes: "" });
    load();
  };

  // ─── import helpers ─────────────────────────────────────────────────────────
  const resetImport = () => {
    setImportFile(null);
    setImportPreview(null);
    setImportError(null);
    setFileInputKey((k) => k + 1);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;

    if (!project) {
      setImportError("No project selected. Please select a project first.");
      setFileInputKey((k) => k + 1);
      return;
    }

    setImportFile(f);
    setImportLoading(true);
    setImportError(null);
    setImportPreview(null);

    try {
      const fd = new FormData();
      fd.append("file", f);
      fd.append("projectId", project.id);
      fd.append("preview", "true");

      const r = await fetch("/api/progress/import", { method: "POST", body: fd });
      const d = await r.json();

      if (!r.ok || !d.success) {
        setImportError(d.error || "Failed to read the file. Check the format and try again.");
        return;
      }
      if (!d.data || d.data.totalRows === 0) {
        setImportError("No progress rows found. Check that the file has Date, Planned %, and Actual % columns.");
        return;
      }
      setImportPreview(d.data);
    } catch {
      setImportError("Could not upload the file. Check your connection and try again.");
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportConfirm = async () => {
    if (!importFile || !project || importLoading) return;
    setImportLoading(true);
    setImportError(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("projectId", project.id);
      fd.append("preview", "false");

      const r = await fetch("/api/progress/import", { method: "POST", body: fd });
      const d = await r.json();

      if (!r.ok || !d.success) {
        setImportError(d.error || "Import failed. Please try again.");
        return;
      }

      const imported = d.data?.imported ?? 0;
      setImportModal(false);
      resetImport();
      setImportSuccess(
        `Successfully imported ${imported} progress record${imported === 1 ? "" : "s"}.`
      );
      await load();
    } catch {
      setImportError("Import failed. Check your connection and try again.");
    } finally {
      setImportLoading(false);
    }
  };

  // ─── chart data ─────────────────────────────────────────────────────────────
  const chartData = records.slice().reverse().map((r) => ({
    date: r.date.substring(0, 10),
    Planned: r.plannedPct,
    Actual: r.actualPct,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Progress Management</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload size={14} />}
            onClick={() => { resetImport(); setImportModal(true); }}
            disabled={importLoading}
          >
            Import
          </Button>
          <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)}>
            Record Progress
          </Button>
        </div>
      </div>

      {/* Import success banner */}
      {importSuccess && (
        <div className="flex items-start justify-between gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
          <div className="flex items-start gap-2 text-sm text-green-800">
            <CheckCircle size={16} className="mt-0.5 shrink-0" />
            <span>{importSuccess}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setImportSuccess(null)}>Dismiss</Button>
        </div>
      )}

      {/* S-Curve chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Progress S-Curve</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                <Legend />
                <Area type="monotone" dataKey="Planned" stroke="#1E3A5F" fill="#1E3A5F20" strokeWidth={2} />
                <Area type="monotone" dataKey="Actual" stroke="#E8740C" fill="#E8740C20" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Records table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Date</Th>
                <Th>Period</Th>
                <Th className="text-right">Planned %</Th>
                <Th className="text-right">Actual %</Th>
                <Th className="text-right">Variance</Th>
                <Th>Notes</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td className="text-center py-8" colSpan={6}>Loading…</Td></Tr>
              ) : records.length === 0 ? (
                <Tr><Td className="text-center py-10 text-gray-400" colSpan={6}>No progress records yet.</Td></Tr>
              ) : records.map((r) => {
                const variance = r.actualPct - r.plannedPct;
                return (
                  <Tr key={r.id}>
                    <Td className="text-sm">{formatDate(r.date)}</Td>
                    <Td><span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{r.period}</span></Td>
                    <Td className="text-right">{formatPercent(r.plannedPct)}</Td>
                    <Td className="text-right font-semibold">{formatPercent(r.actualPct)}</Td>
                    <Td className={`text-right font-medium ${variance >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {variance >= 0 ? "+" : ""}{formatPercent(variance)}
                    </Td>
                    <Td className="text-xs text-gray-500">{r.notes || "—"}</Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      {/* Record Progress Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Record Progress" size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <Select label="Period" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}
            options={[{ value: "DAILY", label: "Daily" }, { value: "WEEKLY", label: "Weekly" }, { value: "MONTHLY", label: "Monthly" }]} />
          <Input label="Planned %" type="number" min="0" max="100" value={form.plannedPct} onChange={(e) => setForm({ ...form, plannedPct: e.target.value })} required />
          <Input label="Actual %" type="number" min="0" max="100" value={form.actualPct} onChange={(e) => setForm({ ...form, actualPct: e.target.value })} required />
          <Textarea label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
        </div>
      </Modal>

      {/* Import Modal */}
      <Modal
        open={importModal}
        onClose={() => {
          if (importLoading) return;
          setImportModal(false);
          resetImport();
        }}
        title="Import Progress Records"
        size="lg"
        footer={
          importPreview ? (
            <>
              <Button variant="outline" onClick={resetImport} disabled={importLoading}>
                Re-upload
              </Button>
              <Button
                variant="outline"
                onClick={() => { setImportModal(false); resetImport(); }}
                disabled={importLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleImportConfirm}
                loading={importLoading}
                disabled={importLoading || importPreview.validRows === 0}
              >
                Confirm Import ({importPreview.validRows} rows)
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => { setImportModal(false); resetImport(); }}
              disabled={importLoading}
            >
              Close
            </Button>
          )
        }
      >
        {!importPreview ? (
          /* ── File picker phase ── */
          <div>
            {!project && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                Select a project before importing.
              </div>
            )}
            {importError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            <label
              htmlFor="progress-import-file"
              className={`block border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-[#1E3A5F] hover:bg-blue-50 transition-colors ${importLoading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <FileSpreadsheet size={40} className="mx-auto text-gray-400 mb-3" />
              <div className="text-gray-700 font-medium">
                {importFile ? importFile.name : "Click to upload Excel or CSV file"}
              </div>
              <div className="text-sm text-gray-400 mt-1">Supports .xlsx, .xls, .csv</div>
              <div className="text-xs text-gray-400 mt-3">
                Expected columns: Date | Period | Planned % | Actual % | Notes
              </div>
            </label>
            <input
              id="progress-import-file"
              key={fileInputKey}
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              className="hidden"
              onChange={handleFileChange}
            />
            {importLoading && (
              <div className="flex items-center justify-center gap-2 mt-4 text-gray-500">
                <div className="w-4 h-4 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin" />
                Analyzing file…
              </div>
            )}
          </div>
        ) : (
          /* ── Preview phase ── */
          <div className="space-y-4">
            {importError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importFile && (
              <div className="text-sm text-gray-600">
                File: <span className="font-medium">{importFile.name}</span>
                <span className="text-gray-400"> · Sheet: {importPreview.sheetName}, header row {importPreview.headerRow}</span>
              </div>
            )}

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              Records will be appended to the existing {importPreview.existingCount} record{importPreview.existingCount === 1 ? "" : "s"} for this project.
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-700">{importPreview.totalRows}</div>
                <div className="text-xs text-blue-600">Total Rows</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-700">{importPreview.validRows}</div>
                <div className="text-xs text-green-600">Valid Rows</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-700">{importPreview.errorRows}</div>
                <div className="text-xs text-red-600">Errors</div>
              </div>
            </div>

            {/* Validation errors */}
            {importPreview.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-red-700 font-medium text-sm mb-2">
                  <AlertTriangle size={14} /> Validation Errors
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {importPreview.errors.map((e, i) => (
                    <div key={i} className="text-xs text-red-600">
                      Row {e.row}: {e.errors.join(", ")}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sample preview */}
            {importPreview.sample.length > 0 && (
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2">Preview (first 10 rows)</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-gray-100">
                      <tr>
                        {["Date", "Period", "Planned %", "Actual %", "Variance", "Notes"].map((h) => (
                          <th key={h} className="px-2 py-1.5 text-left text-gray-600 font-medium border border-gray-200">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreview.sample.map((r, i) => {
                        const variance = r.actualPct - r.plannedPct;
                        return (
                          <tr key={i} className="even:bg-gray-50">
                            <td className="px-2 py-1 border border-gray-200">{r.date}</td>
                            <td className="px-2 py-1 border border-gray-200">
                              <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">{r.period}</span>
                            </td>
                            <td className="px-2 py-1 border border-gray-200 text-right">{r.plannedPct.toFixed(1)}%</td>
                            <td className="px-2 py-1 border border-gray-200 text-right font-semibold">{r.actualPct.toFixed(1)}%</td>
                            <td className={`px-2 py-1 border border-gray-200 text-right font-medium ${variance >= 0 ? "text-green-600" : "text-red-600"}`}>
                              {variance >= 0 ? "+" : ""}{variance.toFixed(1)}%
                            </td>
                            <td className="px-2 py-1 border border-gray-200 text-gray-500">{r.notes || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
