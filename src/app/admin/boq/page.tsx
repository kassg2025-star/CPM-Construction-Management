"use client";
import React, { useEffect, useState, useRef } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/utils";
import { Plus, Upload, Download, Edit2, Trash2, AlertCircle, CheckCircle, FileSpreadsheet } from "lucide-react";

interface BOQItem {
  id: string; boqNo: string; description: string; rowType?: string; unit: string;
  originalQty: number; revisedQty: number | null; rate: number;
  originalAmount: number; revisedAmount: number | null;
  executedQty: number; progress: number;
  wbs?: { code: string; name: string } | null;
}

interface ImportResult {
  preview: boolean; totalRows: number; validRows: number; errorRows: number;
  skippedEmpty?: number;
  existingCount?: number;
  sheetName?: string;
  headerRow?: number;
  errors: { row: number; errors: string[] }[];
  sample: BOQItem[];
}

type ImportMode = "replace" | "add";
type ImportStep = "upload" | "preview" | "confirm-replace";

function isBillableItem(item: BOQItem): boolean {
  return !item.rowType || item.rowType === "ITEM";
}

function rowTypeLabel(rowType?: string): string {
  if (rowType === "SECTION") return "Section";
  if (rowType === "GROUP") return "Group";
  return "Item";
}

export default function BOQPage() {
  const { project } = useProject();
  const [items, setItems] = useState<BOQItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [addModal, setAddModal] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStep, setImportStep] = useState<ImportStep>("upload");
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    boqNo: "", description: "", unit: "m³", originalQty: "", rate: "", specification: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleteAllModal, setDeleteAllModal] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const loadItems = async () => {
    if (!project) return;
    setLoading(true);
    setLoadError(null);
    try {
      const r = await fetch(`/api/boq?projectId=${project.id}`);
      const d = await r.json();
      if (!r.ok || !d.success) {
        setItems([]);
        setLoadError(d.error || "Failed to load BOQ records.");
        return;
      }
      setItems(d.data || []);
    } catch {
      setItems([]);
      setLoadError("Could not load BOQ records. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!project) {
      setLoading(false);
      setItems([]);
      setLoadError(null);
      return;
    }
    loadItems();
  }, [project]);

  const billableItems = items.filter(isBillableItem);
  const totalOriginal = billableItems.reduce((s, i) => s + i.originalAmount, 0);
  const totalRevised = billableItems.reduce((s, i) => s + (i.revisedAmount || i.originalAmount), 0);
  const totalEV = billableItems.reduce((s, i) => s + (i.executedQty * i.rate), 0);
  const avgProgress = billableItems.length > 0
    ? billableItems.reduce((s, i) => s + i.progress, 0) / billableItems.length
    : 0;

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    try {
      await fetch("/api/boq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          boqNo: form.boqNo,
          description: form.description,
          unit: form.unit,
          originalQty: parseFloat(form.originalQty),
          rate: parseFloat(form.rate),
          specification: form.specification,
        }),
      });
      setAddModal(false);
      setForm({ boqNo: "", description: "", unit: "m³", originalQty: "", rate: "", specification: "" });
      loadItems();
    } finally {
      setSaving(false);
    }
  };

  const resetImportState = () => {
    setImportResult(null);
    setImportFile(null);
    setImportError(null);
    setImportStep("upload");
    if (fileRef.current) fileRef.current.value = "";
  };

  const notifyDataChanged = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("cpm:boq-imported"));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;

    if (!project) {
      setImportError("No project selected. Please select a project first.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setImportFile(f);
    setImportLoading(true);
    setImportError(null);
    setImportResult(null);

    try {
      const fd = new FormData();
      fd.append("file", f);
      fd.append("projectId", project.id);
      fd.append("preview", "true");

      const r = await fetch("/api/boq/import", { method: "POST", body: fd });
      const d = await r.json();

      if (!r.ok || !d.success) {
        setImportError(d.error || "Failed to read the Excel file. Check the format and try again.");
        return;
      }

      if (!d.data || d.data.totalRows === 0) {
        setImportError("The file loaded but no BOQ rows were found. Check that Description and It. No columns exist.");
        return;
      }

      setImportResult({ ...d.data, preview: true });
      setImportStep("preview");
    } catch {
      setImportError("Could not upload the file. Check your connection and try again.");
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportExecute = async (mode: ImportMode) => {
    if (!importFile || !project || importLoading) return;
    setImportLoading(true);
    setImportError(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("projectId", project.id);
      fd.append("preview", "false");
      fd.append("mode", mode);
      const r = await fetch("/api/boq/import", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok || !d.success) {
        setImportError(d.error || "Import failed. Please try again.");
        if (importStep === "confirm-replace") setImportStep("preview");
        return;
      }
      const imported = d.data?.imported ?? 0;
      const modeLabel = mode === "replace" ? "replaced" : "added to";
      setImportModal(false);
      resetImportState();
      setImportSuccess(
        `Successfully imported ${imported} record${imported === 1 ? "" : "s"} — ${modeLabel} the BOQ for ${project.name}.`
      );
      await loadItems();
      notifyDataChanged();
    } catch {
      setImportError("Import failed. Check your connection and try again.");
      if (importStep === "confirm-replace") setImportStep("preview");
    } finally {
      setImportLoading(false);
    }
  };

  const handleExport = () => {
    if (!project) return;
    window.open(`/api/boq/export?projectId=${project.id}`, "_blank");
  };

  const handleDeleteAll = async () => {
    if (!project) return;
    setDeletingAll(true);
    try {
      const r = await fetch(`/api/boq?projectId=${project.id}`, { method: "DELETE" });
      const d = await r.json();
      if (d.success) {
        setDeleteAllModal(false);
        loadItems();
      }
    } finally {
      setDeletingAll(false);
    }
  };

  const units = [
    { value: "m³", label: "m³" }, { value: "m²", label: "m²" }, { value: "m", label: "m" },
    { value: "kg", label: "kg" }, { value: "ton", label: "ton" }, { value: "no.", label: "no." },
    { value: "ls", label: "ls" }, { value: "hr", label: "hr" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Bill of Quantities</h1>
          <p className="text-sm text-gray-500">
            {items.length} records ({billableItems.length} billable items) · {project?.name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" leftIcon={<Download size={14} />} onClick={handleExport} disabled={importLoading}>Export</Button>
          <Button variant="outline" size="sm" leftIcon={<Upload size={14} />} onClick={() => { resetImportState(); setImportModal(true); }} disabled={importLoading}>Import Excel</Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 size={14} />}
            onClick={() => setDeleteAllModal(true)}
            disabled={loading || importLoading || items.length === 0}
          >
            Delete All
          </Button>
          <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)} disabled={importLoading}>Add Item</Button>
        </div>
      </div>

      {importSuccess && (
        <div className="flex items-start justify-between gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
          <div className="flex items-start gap-2 text-sm text-green-800">
            <CheckCircle size={16} className="mt-0.5 shrink-0" />
            <span>{importSuccess}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setImportSuccess(null)}>Dismiss</Button>
        </div>
      )}

      {loadError && (
        <div className="flex items-start justify-between gap-3 p-3 bg-red-50 border border-red-200 rounded-xl">
          <div className="flex items-start gap-2 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadItems}>Retry</Button>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Original BOQ", value: formatCurrency(totalOriginal) },
          { label: "Revised BOQ", value: formatCurrency(totalRevised) },
          { label: "Earned Value", value: formatCurrency(totalEV) },
          { label: "Avg Progress", value: formatPercent(avgProgress) },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="text-xs text-gray-500">{c.label}</div>
            <div className="text-lg font-bold text-gray-900 mt-1">{c.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>BOQ No.</Th>
                <Th>Description</Th>
                <Th>Unit</Th>
                <Th className="text-right">Orig. Qty</Th>
                <Th className="text-right">Rate</Th>
                <Th className="text-right">Amount</Th>
                <Th className="text-right">Executed</Th>
                <Th className="text-right">Progress</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td className="text-center py-8" colSpan={8}>
                  <div className="flex items-center justify-center gap-2 text-gray-400">
                    <div className="w-4 h-4 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
                    Loading…
                  </div>
                </Td></Tr>
              ) : items.length === 0 ? (
                <Tr><Td className="text-center py-12 text-gray-400" colSpan={8 as unknown as number}>
                  No BOQ items. Import an Excel file or add items manually.
                </Td></Tr>
              ) : items.map((item) => {
                const isSection = item.rowType === "SECTION";
                const isGroup = item.rowType === "GROUP";
                const isHeaderRow = isSection || isGroup;

                return (
                <Tr
                  key={item.id}
                  className={
                    isSection
                      ? "bg-[#1E3A5F]/10 border-t-2 border-[#1E3A5F]/20"
                      : isGroup
                        ? "bg-gray-50"
                        : undefined
                  }
                >
                  <Td className={`font-mono text-xs font-medium ${isSection ? "text-[#1E3A5F] font-bold" : "text-[#1E3A5F]"}`}>
                    {item.boqNo}
                  </Td>
                  <Td className="max-w-xs">
                    <div className={`truncate ${isSection ? "font-bold uppercase text-[#1E3A5F]" : isGroup ? "font-semibold text-gray-900" : "text-gray-800"}`}>
                      {item.description}
                    </div>
                    {item.wbs && <div className="text-xs text-gray-400">{item.wbs.code}</div>}
                    {isHeaderRow && (
                      <div className="text-[10px] uppercase tracking-wide text-gray-400 mt-0.5">
                        {rowTypeLabel(item.rowType)}
                      </div>
                    )}
                  </Td>
                  <Td className={isHeaderRow ? "text-gray-400" : undefined}>{item.unit || "—"}</Td>
                  <Td className="text-right">{isHeaderRow && !item.originalQty ? "—" : formatNumber(item.originalQty)}</Td>
                  <Td className="text-right">{isHeaderRow && !item.rate ? "—" : formatCurrency(item.rate)}</Td>
                  <Td className="text-right font-medium">{isHeaderRow && !item.originalAmount ? "—" : formatCurrency(item.originalAmount)}</Td>
                  <Td className="text-right">{isHeaderRow && !item.executedQty ? "—" : formatNumber(item.executedQty)}</Td>
                  <Td className="text-right">
                    {isHeaderRow && item.progress === 0 ? (
                      <span className="text-xs text-gray-400">—</span>
                    ) : (
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 bg-gray-200 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full bg-[#E8740C]"
                          style={{ width: `${Math.min(100, item.progress)}%` }}
                        />
                      </div>
                      <span className="text-xs w-10 text-right">{item.progress.toFixed(1)}%</span>
                    </div>
                    )}
                  </Td>
                </Tr>
              );})}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Modal */}
      <Modal
        open={addModal}
        onClose={() => setAddModal(false)}
        title="Add BOQ Item"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Add Item</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Input label="BOQ No." value={form.boqNo} onChange={(e) => setForm({ ...form, boqNo: e.target.value })} required />
          <Select label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} options={units} />
          <div className="col-span-2">
            <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <Input label="Original Quantity" type="number" value={form.originalQty} onChange={(e) => setForm({ ...form, originalQty: e.target.value })} required />
          <Input label="Rate (USD)" type="number" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} required />
          <div className="col-span-2">
            <Textarea label="Specification" value={form.specification} onChange={(e) => setForm({ ...form, specification: e.target.value })} rows={2} />
          </div>
          {form.originalQty && form.rate && (
            <div className="col-span-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
              <span className="text-sm text-blue-700">
                Amount: <strong>{formatCurrency(parseFloat(form.originalQty || "0") * parseFloat(form.rate || "0"))}</strong>
              </span>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete All Modal */}
      <Modal
        open={deleteAllModal}
        onClose={() => setDeleteAllModal(false)}
        title="Delete All BOQ Records"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteAllModal(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleDeleteAll} loading={deletingAll}>
              Delete All ({items.length})
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle size={18} className="text-red-600 mt-0.5 shrink-0" />
            <div className="text-sm text-red-800">
              This will permanently delete <strong>{items.length}</strong> BOQ records for{" "}
              <strong>{project?.name}</strong>, including section/header rows and billable items.
              This action cannot be undone.
            </div>
          </div>
          <p className="text-sm text-gray-500">
            Tip: export the BOQ to Excel first if you may need a backup.
          </p>
        </div>
      </Modal>

      {/* Import Modal */}
      <Modal
        open={importModal}
        onClose={() => {
          if (importLoading) return;
          setImportModal(false);
          resetImportState();
        }}
        title={
          importStep === "confirm-replace"
            ? "Confirm Replace BOQ"
            : "Import BOQ from Excel"
        }
        size="lg"
        footer={
          importStep === "confirm-replace" ? (
            <>
              <Button variant="outline" onClick={() => setImportStep("preview")} disabled={importLoading}>
                Back
              </Button>
              <Button
                variant="danger"
                onClick={() => handleImportExecute("replace")}
                loading={importLoading}
                disabled={importLoading || !importResult || importResult.validRows === 0}
              >
                Replace & Import ({importResult?.validRows ?? 0} rows)
              </Button>
            </>
          ) : importStep === "preview" && importResult ? (
            <>
              <Button
                variant="outline"
                onClick={() => { setImportModal(false); resetImportState(); }}
                disabled={importLoading}
              >
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={resetImportState}
                disabled={importLoading}
              >
                Re-upload
              </Button>
              <Button
                variant="danger"
                onClick={() => setImportStep("confirm-replace")}
                disabled={importLoading || importResult.validRows === 0}
              >
                Replace Existing BOQ
              </Button>
              <Button
                onClick={() => handleImportExecute("add")}
                loading={importLoading}
                disabled={importLoading || importResult.validRows === 0}
              >
                Add to Existing BOQ
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => { setImportModal(false); resetImportState(); }}
              disabled={importLoading}
            >
              Close
            </Button>
          )
        }
      >
        {importStep === "confirm-replace" && importResult ? (
          <div className="space-y-4">
            {importError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={20} className="text-red-600 mt-0.5 shrink-0" />
              <div className="text-sm text-red-800 space-y-2">
                <p>
                  This will permanently delete <strong>{importResult.existingCount ?? items.length}</strong> existing
                  BOQ record{(importResult.existingCount ?? items.length) === 1 ? "" : "s"} for{" "}
                  <strong>{project?.name}</strong> and import{" "}
                  <strong>{importResult.validRows}</strong> new record{importResult.validRows === 1 ? "" : "s"} from{" "}
                  <strong>{importFile?.name}</strong>.
                </p>
                <p className="text-red-700">
                  Only this project&apos;s BOQ will be affected. If the import fails, the previous BOQ is restored automatically.
                </p>
              </div>
            </div>
          </div>
        ) : importStep === "preview" && importResult ? (
          <div className="space-y-4">
            {importError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            {importFile && (
              <div className="text-sm text-gray-600">
                File: <span className="font-medium">{importFile.name}</span>
                {importResult.sheetName && (
                  <span className="text-gray-400"> · Sheet: {importResult.sheetName}, header row {importResult.headerRow ?? 1}</span>
                )}
              </div>
            )}

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              Choose how to import: <strong>Replace</strong> removes this project&apos;s current BOQ first;
              {" "}<strong>Add</strong> keeps existing records and appends the new rows.
              {(importResult.existingCount ?? items.length) > 0 && (
                <span className="block mt-1 text-blue-700">
                  Current project has {importResult.existingCount ?? items.length} existing record{(importResult.existingCount ?? items.length) === 1 ? "" : "s"}.
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-700">{importResult.totalRows}</div>
                <div className="text-xs text-blue-600">Total Rows</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-700">{importResult.validRows}</div>
                <div className="text-xs text-green-600">Valid Rows</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-700">{importResult.errorRows}</div>
                <div className="text-xs text-red-600">Errors</div>
              </div>
            </div>

            {importResult.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-red-700 font-medium text-sm mb-2">
                  <AlertCircle size={14} /> Validation Errors
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {importResult.errors.map((e, i) => (
                    <div key={i} className="text-xs text-red-600">Row {e.row}: {e.errors.join(", ")}</div>
                  ))}
                </div>
              </div>
            )}

            {importResult.sample.length > 0 && (
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2">Preview (first 10 rows)</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-gray-100">
                      <tr>
                        {["It. No", "Description", "Type", "Unit", "Qty", "Rate", "Amount"].map((h) => (
                          <th key={h} className="px-2 py-1.5 text-left text-gray-600 font-medium border border-gray-200">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importResult.sample.map((r, i) => (
                        <tr key={i} className={`even:bg-gray-50 ${r.rowType === "SECTION" ? "bg-blue-50 font-semibold" : r.rowType === "GROUP" ? "bg-gray-100" : ""}`}>
                          <td className="px-2 py-1 border border-gray-200">{r.boqNo}</td>
                          <td className="px-2 py-1 border border-gray-200 max-w-[200px] truncate">{r.description}</td>
                          <td className="px-2 py-1 border border-gray-200">{rowTypeLabel(r.rowType)}</td>
                          <td className="px-2 py-1 border border-gray-200">{r.unit || "—"}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.originalQty}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.rate}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{formatCurrency(r.originalAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {importLoading && (
              <div className="flex items-center justify-center gap-2 py-2 text-gray-500">
                <div className="w-4 h-4 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin" />
                Importing…
              </div>
            )}
          </div>
        ) : (
          <div>
            {!project && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                Select a project before importing a BOQ file.
              </div>
            )}
            {importError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            <label
              htmlFor="boq-import-file"
              className={`block border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-[#1E3A5F] hover:bg-blue-50 transition-colors ${importLoading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <FileSpreadsheet size={40} className="mx-auto text-gray-400 mb-3" />
              <div className="text-gray-700 font-medium">
                {importFile ? importFile.name : "Click to upload Excel file"}
              </div>
              <div className="text-sm text-gray-400 mt-1">Supports .xlsx, .xls, .csv</div>
              <div className="text-xs text-gray-400 mt-3">
                Expected columns: It. No | Description | Unit | Quantity | Rate | Amount | Executed | Progress
              </div>
            </label>
            <input
              id="boq-import-file"
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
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
        )}
      </Modal>
    </div>
  );
}
