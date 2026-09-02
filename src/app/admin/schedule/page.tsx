"use client";
import React, { useEffect, useState, useRef } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { ProgressBar } from "@/components/ui/progress-bar";
import { statusBadge } from "@/components/ui/badge";
import { formatDate, formatPercent, daysBetween } from "@/lib/utils";
import { Plus, BarChart2, AlertTriangle, Upload, Download, CheckCircle, FileSpreadsheet } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface Activity {
  id: string; activityCode: string; name: string; description?: string;
  startDate: string; finishDate: string; duration: number;
  plannedProgress: number; actualProgress: number;
  isMilestone: boolean; isCritical: boolean; isHeader?: boolean; float: number;
  status: string; weight: number;
  wbs?: { code: string; name: string } | null;
}

interface ImportResult {
  preview: boolean;
  totalRows: number;
  validRows: number;
  taskRows?: number;
  headerRows?: number;
  errorRows: number;
  skippedEmpty?: number;
  existingCount?: number;
  sheetName?: string;
  headerRow?: number;
  errors: { row: number; errors: string[] }[];
  sample: {
    activityCode: string;
    name: string;
    startDate: string;
    finishDate: string;
    duration: number;
    plannedProgress: number;
    actualProgress: number;
    status: string;
    isHeader?: boolean;
  }[];
}

function isSchedulableActivity(activity: Activity): boolean {
  return !activity.isHeader;
}

export default function SchedulePage() {
  const { project } = useProject();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [progressModal, setProgressModal] = useState<Activity | null>(null);
  const [view, setView] = useState<"list" | "gantt">("list");
  const [form, setForm] = useState({
    activityCode: "", name: "", startDate: "", finishDate: "",
    duration: "7", weight: "1", isMilestone: false, isCritical: false,
  });
  const [progressValue, setProgressValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [replaceMode, setReplaceMode] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    if (!project) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/activities?projectId=${project.id}`);
      const d = await r.json();
      setActivities(d.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [project]);

  const resetImportState = () => {
    setImportResult(null);
    setImportFile(null);
    setImportError(null);
    setReplaceMode(false);
    setFileInputKey((k) => k + 1); // force fresh input mount so same file can be re-selected
  };

  const handleExport = (format: "xlsx" | "csv" = "xlsx") => {
    if (!project) return;
    window.open(`/api/activities/export?projectId=${project.id}&format=${format}`, "_blank");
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

      const r = await fetch("/api/activities/import", { method: "POST", body: fd });
      const d = await r.json();

      if (!r.ok || !d.success) {
        setImportError(d.error || "Failed to read the file. Check the format and try again.");
        return;
      }

      if (!d.data || d.data.totalRows === 0) {
        setImportError("The file loaded but no schedule rows were found. Check column headers.");
        return;
      }

      setImportResult({ ...d.data, preview: true });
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
      fd.append("replace", replaceMode ? "true" : "false");

      const r = await fetch("/api/activities/import", { method: "POST", body: fd });
      const d = await r.json();

      if (!r.ok || !d.success) {
        setImportError(d.error || "Import failed. Please try again.");
        return;
      }

      const imported = d.data?.imported ?? 0;
      const wasReplaced = d.data?.replaced ?? false;
      setImportModal(false);
      resetImportState();
      setImportSuccess(
        wasReplaced
          ? `Schedule replaced: ${imported} activit${imported === 1 ? "y" : "ies"} imported (previous schedule deleted).`
          : `Successfully imported ${imported} activit${imported === 1 ? "y" : "ies"} into the schedule.`
      );
      await load();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("cpm:schedule-imported"));
      }
    } catch {
      setImportError("Import failed. Check your connection and try again.");
    } finally {
      setImportLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    try {
      await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          activityCode: form.activityCode,
          name: form.name,
          startDate: form.startDate,
          finishDate: form.finishDate,
          duration: parseInt(form.duration),
          weight: parseFloat(form.weight),
          isMilestone: form.isMilestone,
          isCritical: form.isCritical,
        }),
      });
      setAddModal(false);
      setForm({ activityCode: "", name: "", startDate: "", finishDate: "", duration: "7", weight: "1", isMilestone: false, isCritical: false });
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProgress = async () => {
    if (!progressModal || !project) return;
    setSaving(true);
    try {
      const pct = parseFloat(progressValue);
      if (isNaN(pct) || pct < 0 || pct > 100) return;
      // POST /api/progress creates the ProgressRecord and also updates
      // Activity.actualProgress and status as a side-effect — no separate
      // PATCH needed, which avoids a duplicate write.
      const r = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          activityId: progressModal.id,
          date: new Date().toISOString().split("T")[0],
          period: "DAILY",
          plannedPct: progressModal.plannedProgress,
          actualPct: pct,
        }),
      });
      if (!r.ok) return; // server error logged server-side
      setProgressModal(null);
      setProgressValue("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const schedulableActivities = activities.filter(isSchedulableActivity);
  const headerCount = activities.length - schedulableActivities.length;

  // Gantt chart data
  const projectStart = project?.startDate ? new Date(project.startDate) : new Date();
  const ganttData = schedulableActivities.slice(0, 15).map((a) => {
    const start = daysBetween(projectStart, new Date(a.startDate));
    const dur = a.duration;
    const actualEnd = (a.actualProgress / 100) * dur;
    return {
      name: a.name.substring(0, 30),
      planned: dur,
      actual: actualEnd,
      offset: Math.max(0, start),
      critical: a.isCritical,
    };
  });

  const totalWeight = schedulableActivities.reduce((s, a) => s + a.weight, 0);
  const overallActual = totalWeight > 0 ? schedulableActivities.reduce((s, a) => s + (a.actualProgress * a.weight) / totalWeight, 0) : 0;
  const overallPlanned = totalWeight > 0 ? schedulableActivities.reduce((s, a) => s + (a.plannedProgress * a.weight) / totalWeight, 0) : 0;
  const completed = schedulableActivities.filter((a) => a.status === "COMPLETED").length;
  const critical = schedulableActivities.filter((a) => a.isCritical).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Schedule Management</h1>
          <p className="text-sm text-gray-500">
            {activities.length} records ({schedulableActivities.length} tasks{headerCount > 0 ? `, ${headerCount} WBS headers` : ""}) · {project?.name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant={view === "list" ? "primary" : "outline"} size="sm" onClick={() => setView("list")}>List</Button>
          <Button variant={view === "gantt" ? "primary" : "outline"} size="sm" onClick={() => setView("gantt")}>Gantt</Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download size={14} />}
            onClick={() => handleExport("xlsx")}
            disabled={importLoading || activities.length === 0}
          >
            Export File
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload size={14} />}
            onClick={() => { resetImportState(); setImportModal(true); }}
            disabled={importLoading}
          >
            Import File
          </Button>
          <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)} disabled={importLoading}>
            Add Activity
          </Button>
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

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Activities", value: activities.length },
          { label: "Completed", value: completed },
          { label: "Critical Path", value: critical },
          { label: "Overall Progress", value: `${overallActual.toFixed(1)}%` },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="text-xs text-gray-500">{c.label}</div>
            <div className="text-2xl font-bold text-[#1E3A5F] mt-1">{c.value}</div>
          </div>
        ))}
      </div>

      {/* Overall progress */}
      <Card>
        <CardContent className="py-4">
          <div className="grid grid-cols-2 gap-4">
            <ProgressBar label="Planned Progress" value={overallPlanned} showValue color="blue" size="lg" />
            <ProgressBar label="Actual Progress" value={overallActual} showValue color={overallActual >= overallPlanned ? "green" : "red"} size="lg" />
          </div>
        </CardContent>
      </Card>

      {view === "gantt" ? (
        <Card>
          <CardHeader><CardTitle>Gantt Chart</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-1">
              {schedulableActivities.slice(0, 20).map((a) => {
                const barStart = Math.max(0, daysBetween(projectStart, new Date(a.startDate)));
                const totalDays = daysBetween(projectStart, project?.completionDate ? new Date(project.completionDate) : new Date()) || 365;
                const leftPct = (barStart / totalDays) * 100;
                const widthPct = (a.duration / totalDays) * 100;
                const actualWidth = (a.actualProgress / 100) * widthPct;

                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <div className="w-40 flex-shrink-0 text-xs truncate text-gray-700 flex items-center gap-1">
                      {a.isCritical && <span className="w-1.5 h-1.5 bg-red-500 rounded-full flex-shrink-0" />}
                      {a.name}
                    </div>
                    <div className="flex-1 h-5 bg-gray-100 rounded relative overflow-hidden">
                      {/* Planned bar */}
                      <div
                        className="absolute top-0 h-full bg-[#1E3A5F]/30 rounded"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                      {/* Actual bar */}
                      <div
                        className={`absolute top-0 h-full rounded ${a.isCritical ? "bg-red-500" : "bg-[#E8740C]"}`}
                        style={{ left: `${leftPct}%`, width: `${actualWidth}%` }}
                      />
                    </div>
                    <div className="w-12 text-xs text-right text-gray-500">{a.actualProgress.toFixed(0)}%</div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 mt-4 text-xs text-gray-500">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#1E3A5F]/30" /> Planned</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[#E8740C]" /> Actual</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-500" /> Critical</span>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <Thead>
                <tr>
                  <Th>Code</Th>
                  <Th>Activity Name</Th>
                  <Th>Start</Th>
                  <Th>Finish</Th>
                  <Th>Duration</Th>
                  <Th>Planned %</Th>
                  <Th>Actual %</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </Thead>
              <Tbody>
                {loading ? (
                  <Tr><Td className="text-center py-8" colSpan={9}>Loading…</Td></Tr>
                ) : activities.length === 0 ? (
                  <Tr><Td className="text-center py-12 text-gray-400" colSpan={9}>No activities. Click "Add Activity" to start.</Td></Tr>
                ) : activities.map((a) => {
                  const isHeader = !!a.isHeader;

                  return (
                  <Tr key={a.id} className={isHeader ? "bg-[#1E3A5F]/10 border-t-2 border-[#1E3A5F]/20" : undefined}>
                    <Td className={`font-mono text-xs ${isHeader ? "font-bold text-[#1E3A5F]" : "text-[#1E3A5F]"}`}>
                      {a.activityCode}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        {!isHeader && a.isCritical && <AlertTriangle size={12} className="text-red-500 flex-shrink-0" />}
                        <span className={`text-sm ${isHeader ? "font-bold uppercase text-[#1E3A5F]" : "text-gray-800"}`}>
                          {a.name}
                        </span>
                        {isHeader && (
                          <span className="text-[10px] uppercase tracking-wide bg-[#1E3A5F]/10 text-[#1E3A5F] px-1.5 py-0.5 rounded">
                            WBS Header
                          </span>
                        )}
                        {!isHeader && a.isMilestone && (
                          <span className="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">Milestone</span>
                        )}
                      </div>
                    </Td>
                    <Td className="text-xs">{isHeader ? "—" : formatDate(a.startDate)}</Td>
                    <Td className="text-xs">{isHeader ? "—" : formatDate(a.finishDate)}</Td>
                    <Td className="text-xs">{isHeader ? "—" : `${a.duration}d`}</Td>
                    <Td>
                      {isHeader ? (
                        <span className="text-xs text-gray-400">—</span>
                      ) : (
                        <>
                          <ProgressBar value={a.plannedProgress} size="sm" showValue={false} className="w-20" />
                          <span className="text-xs text-gray-500">{a.plannedProgress.toFixed(0)}%</span>
                        </>
                      )}
                    </Td>
                    <Td>
                      {isHeader ? (
                        <span className="text-xs text-gray-400">—</span>
                      ) : (
                        <>
                          <ProgressBar
                            value={a.actualProgress} size="sm" showValue={false} className="w-20"
                            color={a.actualProgress >= a.plannedProgress ? "green" : "red"}
                          />
                          <span className="text-xs text-gray-500">{a.actualProgress.toFixed(0)}%</span>
                        </>
                      )}
                    </Td>
                    <Td>{isHeader ? <span className="text-xs text-gray-400">Section</span> : statusBadge(a.status)}</Td>
                    <Td>
                      {!isHeader && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setProgressModal(a); setProgressValue(String(a.actualProgress)); }}
                        >
                          Update
                        </Button>
                      )}
                    </Td>
                  </Tr>
                );})}
              </Tbody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Add Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Activity" size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Add</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Input label="Activity Code" value={form.activityCode} onChange={(e) => setForm({ ...form, activityCode: e.target.value })} required />
          <Input label="Duration (days)" type="number" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
          <div className="col-span-2">
            <Input label="Activity Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <Input label="Start Date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
          <Input label="Finish Date" type="date" value={form.finishDate} onChange={(e) => setForm({ ...form, finishDate: e.target.value })} required />
          <Input label="Weight" type="number" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} hint="Used for weighted average progress" />
          <div className="flex gap-4 items-center pt-4">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isMilestone} onChange={(e) => setForm({ ...form, isMilestone: e.target.checked })} className="rounded" />
              Milestone
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.isCritical} onChange={(e) => setForm({ ...form, isCritical: e.target.checked })} className="rounded" />
              Critical Path
            </label>
          </div>
        </div>
      </Modal>

      {/* Update Progress Modal */}
      <Modal open={!!progressModal} onClose={() => setProgressModal(null)} title="Update Progress" size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setProgressModal(null)}>Cancel</Button>
            <Button onClick={handleUpdateProgress} loading={saving}>Update</Button>
          </>
        }
      >
        {progressModal && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <div className="text-sm font-medium text-gray-900">{progressModal.name}</div>
              <div className="text-xs text-gray-500 mt-0.5">Code: {progressModal.activityCode}</div>
            </div>
            <Input
              label="Actual Progress (%)"
              type="number"
              min="0" max="100"
              value={progressValue}
              onChange={(e) => setProgressValue(e.target.value)}
            />
            <div className="text-xs text-gray-500">
              Current planned: {progressModal.plannedProgress.toFixed(1)}% | Current actual: {progressModal.actualProgress.toFixed(1)}%
            </div>
          </div>
        )}
      </Modal>

      {/* Import Modal */}
      <Modal
        open={importModal}
        onClose={() => {
          if (importLoading) return;
          setImportModal(false);
          resetImportState();
        }}
        title="Import Schedule from File"
        size="lg"
        footer={
          importResult ? (
            <>
              {/* Preview phase — show Re-upload only when not already in replace mode */}
              {!replaceMode && (
                <Button
                  variant="outline"
                  onClick={() => { setReplaceMode(true); setImportResult(null); setImportFile(null); setImportError(null); setFileInputKey((k) => k + 1); }}
                  disabled={importLoading}
                >
                  Re-upload (Replace)
                </Button>
              )}
              {replaceMode && (
                <Button
                  variant="outline"
                  onClick={() => { setReplaceMode(false); setImportResult(null); setImportFile(null); setImportError(null); setFileInputKey((k) => k + 1); }}
                  disabled={importLoading}
                >
                  Back
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => { setImportModal(false); resetImportState(); }}
                disabled={importLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleImportConfirm}
                loading={importLoading}
                disabled={importLoading || importResult.validRows === 0}
              >
                {replaceMode
                  ? `Confirm Replace (${importResult.validRows} rows)`
                  : `Confirm Import (${importResult.validRows} rows)`}
              </Button>
            </>
          ) : (
            /* File-picker phase */
            <>
              {replaceMode && (
                <Button
                  variant="outline"
                  onClick={() => { setReplaceMode(false); setImportError(null); }}
                  disabled={importLoading}
                >
                  Back
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => { setImportModal(false); resetImportState(); }}
                disabled={importLoading}
              >
                {replaceMode ? "Cancel" : "Close"}
              </Button>
              {replaceMode && (
                <Button
                  disabled
                  title="Upload a file first to preview before confirming replace"
                >
                  Confirm Replace
                </Button>
              )}
            </>
          )
        }
      >
        {!importResult ? (
          <div>
            {!project && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                Select a project before importing a schedule file.
              </div>
            )}
            {replaceMode && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span><strong>Replace mode:</strong> Confirming this import will delete all {activities.length} existing activit{activities.length === 1 ? "y" : "ies"} and replace them with the new file.</span>
              </div>
            )}
            {importError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            <label
              htmlFor="schedule-import-file"
              className={`block border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-[#1E3A5F] hover:bg-blue-50 transition-colors ${importLoading ? "opacity-60 pointer-events-none" : ""}`}
            >
              <FileSpreadsheet size={40} className="mx-auto text-gray-400 mb-3" />
              <div className="text-gray-700 font-medium">
                {importFile ? importFile.name : "Click to upload Excel or CSV file"}
              </div>
              <div className="text-sm text-gray-400 mt-1">Supports .xlsx, .xls, .csv</div>
              <div className="text-xs text-gray-400 mt-3">
                Expected columns: Activity Code | Activity Name | Start Date | Finish Date | Duration | Planned % | Actual % | Status | Weight | Milestone | Critical
              </div>
            </label>
            <input
              id="schedule-import-file"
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
                {importResult.sheetName && (
                  <span className="text-gray-400"> · Sheet: {importResult.sheetName}, header row {importResult.headerRow ?? 1}</span>
                )}
              </div>
            )}

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              {replaceMode ? (
                <span className="font-medium text-red-700">⚠ Replace mode — all existing activities will be deleted before import.</span>
              ) : (
                <>
                  Imported activities are appended to the current schedule
                  {(importResult.existingCount ?? activities.length) > 0 && (
                    <span className="block mt-1 text-blue-700">
                      Current project has {importResult.existingCount ?? activities.length} existing activit{(importResult.existingCount ?? activities.length) === 1 ? "y" : "ies"}.
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-700">{importResult.totalRows}</div>
                <div className="text-xs text-blue-600">Total Rows</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-700">{importResult.validRows}</div>
                <div className="text-xs text-green-600">Valid Rows</div>
              </div>
              <div className="p-3 bg-indigo-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-indigo-700">{importResult.headerRows ?? 0}</div>
                <div className="text-xs text-indigo-600">WBS Headers</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-700">{importResult.errorRows}</div>
                <div className="text-xs text-red-600">Errors</div>
              </div>
            </div>

            {importResult.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-red-700 font-medium text-sm mb-2">
                  <AlertTriangle size={14} /> Validation Errors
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
                        {["Code", "Activity Name", "Type", "Start", "Finish", "Duration", "Planned %", "Actual %"].map((h) => (
                          <th key={h} className="px-2 py-1.5 text-left text-gray-600 font-medium border border-gray-200">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importResult.sample.map((r, i) => (
                        <tr key={i} className={r.isHeader ? "bg-[#1E3A5F]/10 font-semibold" : "even:bg-gray-50"}>
                          <td className="px-2 py-1 border border-gray-200">{r.activityCode}</td>
                          <td className="px-2 py-1 border border-gray-200 max-w-[200px] truncate">{r.name}</td>
                          <td className="px-2 py-1 border border-gray-200">{r.isHeader ? "WBS Header" : "Task"}</td>
                          <td className="px-2 py-1 border border-gray-200">{r.isHeader ? "—" : r.startDate}</td>
                          <td className="px-2 py-1 border border-gray-200">{r.isHeader ? "—" : r.finishDate}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.isHeader ? "—" : `${r.duration}d`}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.plannedProgress.toFixed(0)}%</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.actualProgress.toFixed(0)}%</td>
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
        )}
      </Modal>
    </div>
  );
}
