"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatNumber } from "@/lib/utils";
import { Calculator, Plus, Trash2, Download, Upload, AlertTriangle, CheckCircle, RefreshCw, WifiOff } from "lucide-react";
import * as XLSX from "xlsx";

// ─── types ────────────────────────────────────────────────────────────────────
interface Row {
  id: string;
  description: string;
  type: string;
  length: string;
  width: string;
  height: string;
  count: string;
  unit: string;
}

interface ImportedRow {
  description: string;
  type: string;
  length: string;
  width: string;
  height: string;
  count: string;
  unit: string;
  error?: string;
}

// ─── constants ────────────────────────────────────────────────────────────────
const TYPES = [
  { value: "VOLUME",    label: "Volume (L × W × H)" },
  { value: "AREA",      label: "Area (L × W)"        },
  { value: "LENGTH",    label: "Length"               },
  { value: "COUNT",     label: "Count"                },
  { value: "BLOCKWORK", label: "Blockwork (L × H − Openings)" },
];

const VALID_TYPES = new Set(["VOLUME", "AREA", "LENGTH", "COUNT", "BLOCKWORK"]);
const UNITS = ["m³", "m²", "m", "no.", "kg", "ton"];

// ─── helpers ──────────────────────────────────────────────────────────────────
function calcResult(r: Row): number {
  const L = parseFloat(r.length) || 0;
  const W = parseFloat(r.width)  || 0;
  const H = parseFloat(r.height) || 0;
  const N = parseFloat(r.count)  || 1;
  switch (r.type) {
    case "VOLUME":    return L * W * H * N;
    case "AREA":      return L * W * N;
    case "LENGTH":    return L * N;
    case "COUNT":     return N;
    case "BLOCKWORK": return Math.max(0, L * H - W) * N;
    default:          return 0;
  }
}

function normalizeType(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (VALID_TYPES.has(s)) return s;
  if (s.includes("VOL"))   return "VOLUME";
  if (s.includes("AREA"))  return "AREA";
  if (s.includes("LEN"))   return "LENGTH";
  if (s.includes("COUNT") || s.includes("NR") || s.includes("NO")) return "COUNT";
  if (s.includes("BLOCK")) return "BLOCKWORK";
  return "VOLUME"; // default
}

function normalizeUnit(raw: string): string {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s.includes("m3") || s.includes("m³") || s.includes("cubic")) return "m³";
  if (s.includes("m2") || s.includes("m²") || s.includes("sqm"))   return "m²";
  if (s === "m" || s.includes("lin") || s.includes("lm"))           return "m";
  if (s.includes("kg"))                                              return "kg";
  if (s.includes("ton"))                                             return "ton";
  return "no.";
}

function getCell(row: Record<string, unknown>, ...keys: string[]): unknown {
  const lk = Object.fromEntries(Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v]));
  for (const k of keys) {
    const v = lk[k.toLowerCase()];
    if (v !== null && v !== undefined && String(v).trim() !== "") return v;
  }
  return null;
}

function parseNum(v: unknown): string {
  if (v === null || v === undefined || String(v).trim() === "") return "";
  const n = parseFloat(String(v));
  return isNaN(n) ? "" : String(n);
}

function parseImportRow(raw: Record<string, unknown>, idx: number): ImportedRow {
  const description = String(getCell(raw, "description", "desc", "item", "name", "activity") ?? "").trim();
  const typeRaw     = String(getCell(raw, "type", "calc type", "calculation type", "formula") ?? "VOLUME");
  const length      = parseNum(getCell(raw, "length", "length (a)", "l", "a", "dim a", "dimension a"));
  const width       = parseNum(getCell(raw, "width",  "width (b)",  "w", "b", "dim b", "dimension b", "openings", "opening"));
  const height      = parseNum(getCell(raw, "height", "height (c)", "h", "c", "dim c", "dimension c"));
  const count       = parseNum(getCell(raw, "count",  "count (n)",  "n", "qty", "quantity", "no", "nr")) || "1";
  const unitRaw     = String(getCell(raw, "unit", "uom", "units") ?? "no.");
  const type        = normalizeType(typeRaw);
  const unit        = normalizeUnit(unitRaw);

  // Flag rows with no meaningful data
  if (!description && !length && !width && !height) {
    return { description, type, length, width, height, count, unit, error: "empty" };
  }

  return { description, type, length, width, height, count, unit };
}

// ─── retry-aware fetch ────────────────────────────────────────────────────────
const RETRY_INTERVAL_MS = 5000;
const MAX_RETRIES       = 5;

async function fetchWithRetry(
  input: RequestInfo,
  init: RequestInit | undefined,
  onRetry: (attempt: number, remaining: number) => void,
  signal?: AbortSignal
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(input, { ...init, signal });
    if (res.status < 500 || attempt >= MAX_RETRIES) return res;
    attempt++;
    onRetry(attempt, MAX_RETRIES - attempt);
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, RETRY_INTERVAL_MS);
      signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); });
    });
  }
}

// ─── component ────────────────────────────────────────────────────────────────
export default function TakeoffPage() {
  const [rows, setRows] = useState<Row[]>([
    { id: "1", description: "", type: "VOLUME", length: "", width: "", height: "", count: "1", unit: "m³" },
  ]);

  // import modal state
  const [importModal, setImportModal]   = useState(false);
  const [importFile,  setImportFile]    = useState<File | null>(null);
  const [importRows,  setImportRows]    = useState<ImportedRow[]>([]);
  const [importError, setImportError]   = useState<string | null>(null);
  const [importParsed, setImportParsed] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  // retry / server-error banner state
  const [retryBanner, setRetryBanner]     = useState<{ attempt: number; remaining: number } | null>(null);
  const [serverError,  setServerError]    = useState<string | null>(null);
  const retryAbortRef = useRef<AbortController | null>(null);

  // ── row helpers ─────────────────────────────────────────────────────────────
  const update = (id: string, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addRow = () => setRows((prev) => [
    ...prev,
    { id: Date.now().toString(), description: "", type: "VOLUME", length: "", width: "", height: "", count: "1", unit: "m³" },
  ]);

  const total = rows.reduce((s, r) => s + calcResult(r), 0);

  // ── template download ────────────────────────────────────────────────────────
  const downloadTemplate = () => {
    const headers = ["Description", "Type", "Length (A)", "Width (B)", "Height (C)", "Count (N)", "Unit", "Result"];
    const sampleRows = [
      ["Pile Cap Concrete",   "VOLUME",    "2.5", "2.5", "1.2", "4",  "m³",  "=C3*D3*E3*F3"],
      ["Slab on Grade",       "AREA",      "20",  "15",  "",    "1",  "m²",  "=C4*D4*F4"],
      ["Perimeter Wall",      "BLOCKWORK", "30",  "8",   "3.5", "1",  "m²",  "=MAX(0,C5*E5-D5)*F5"],
      ["Steel Columns",       "COUNT",     "",    "",    "",    "12", "no.", "=F6"],
      ["Ground Beam",         "LENGTH",    "45",  "",    "",    "1",  "m",   "=C7*F7"],
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    ws["!cols"] = [{ wch: 28 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 14 }];

    const instrData = [
      ["Quantity Takeoff Template — Instructions"],
      [],
      ["Column", "Description"],
      ["Description", "Free-text item name"],
      ["Type", "VOLUME | AREA | LENGTH | COUNT | BLOCKWORK"],
      ["Length (A)", "Primary dimension in metres"],
      ["Width (B)",  "Secondary dimension / opening width for BLOCKWORK"],
      ["Height (C)", "Used for VOLUME and BLOCKWORK only"],
      ["Count (N)",  "Number of repetitions (default 1)"],
      ["Unit",       "m³ | m² | m | no. | kg | ton"],
      [],
      ["Formulas:"],
      ["VOLUME",    "L × W × H × N"],
      ["AREA",      "L × W × N"],
      ["LENGTH",    "L × N"],
      ["COUNT",     "N"],
      ["BLOCKWORK", "(L × H − W) × N"],
    ];
    const wsInstr = XLSX.utils.aoa_to_sheet(instrData);
    wsInstr["!cols"] = [{ wch: 16 }, { wch: 55 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Takeoff Template");
    XLSX.utils.book_append_sheet(wb, wsInstr, "Instructions");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url; a.download = "quantity-takeoff-template.xlsx"; a.click();
    URL.revokeObjectURL(url);
  };

  // ── import helpers ───────────────────────────────────────────────────────────
  const resetImport = () => {
    setImportFile(null);
    setImportRows([]);
    setImportError(null);
    setImportParsed(false);
    setFileInputKey((k) => k + 1);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setImportFile(f);
    setImportError(null);
    setImportParsed(false);
    setImportRows([]);

    try {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = ev.target?.result;
          const wb = XLSX.read(data, { type: "array", cellDates: true });
          const sheetName = wb.SheetNames[0];
          const ws = wb.Sheets[sheetName];

          // detect header row (scan first 15 rows for "description" or "type" header)
          const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
          let headerRowIdx = 0;
          for (let r = range.s.r; r <= Math.min(range.s.r + 14, range.e.r); r++) {
            const cells: string[] = [];
            for (let c = range.s.c; c <= Math.min(range.s.c + 10, range.e.c); c++) {
              const cell = ws[XLSX.utils.encode_cell({ r, c })];
              if (cell?.v) cells.push(String(cell.v).trim().toLowerCase());
            }
            if (cells.some((c) => ["description", "desc", "item", "type"].includes(c))) {
              headerRowIdx = r;
              break;
            }
          }

          const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
            range: headerRowIdx,
            defval: null,
          });

          if (rawRows.length === 0) {
            setImportError("No data rows found. Check the file has Description, Type, and dimension columns.");
            return;
          }

          const parsed = rawRows
            .map((r, i) => parseImportRow(r, i))
            .filter((r) => r.error !== "empty");

          if (parsed.length === 0) {
            setImportError("All rows were empty. Fill in at least a Description or a dimension.");
            return;
          }

          setImportRows(parsed);
          setImportParsed(true);
        } catch {
          setImportError("Could not parse the file. Make sure it is a valid .xlsx or .csv file.");
        }
      };
      reader.onerror = () => setImportError("Failed to read the file.");
      reader.readAsArrayBuffer(f);
    } catch {
      setImportError("Unexpected error reading file.");
    }
  };

  const handleImportConfirm = () => {
    const newRows: Row[] = importRows
      .filter((r) => !r.error)
      .map((r) => ({
        id: Date.now().toString() + Math.random().toString(36).slice(2),
        description: r.description,
        type: r.type,
        length: r.length,
        width: r.width,
        height: r.height,
        count: r.count || "1",
        unit: r.unit,
      }));
    setRows((prev) => [...prev.filter((r) => r.description || r.length || r.width || r.height), ...newRows]);
    setImportModal(false);
    resetImport();
  };

  // ── retry-aware save (example — wired to a hypothetical POST /api/takeoff) ──
  // This pattern is reusable: wrap any fetch() call with fetchWithRetry().
  // Currently the takeoff page is client-only (no persistence API), so this
  // demonstrates the pattern and provides the retryBanner UI for when it is used.
  const handleSaveWithRetry = useCallback(async () => {
    setServerError(null);
    setRetryBanner(null);

    retryAbortRef.current?.abort();
    retryAbortRef.current = new AbortController();

    try {
      const res = await fetchWithRetry(
        "/api/takeoff",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rows }),
        },
        (attempt, remaining) => {
          setRetryBanner({ attempt, remaining });
        },
        retryAbortRef.current.signal
      );

      setRetryBanner(null);

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setServerError(d.error || `Server responded with ${res.status}. Please try again.`);
      }
    } catch (e: unknown) {
      setRetryBanner(null);
      if (e instanceof DOMException && e.name === "AbortError") return;
      setServerError("Could not reach the server. Check your connection.");
    }
  }, [rows]);

  // cleanup abort on unmount
  useEffect(() => () => { retryAbortRef.current?.abort(); }, []);

  // ─── render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* ── Retry banner ─────────────────────────────────────────────────── */}
      {retryBanner && (
        <div className="flex items-center justify-between gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="flex items-center gap-2 text-sm text-amber-800">
            <RefreshCw size={15} className="animate-spin shrink-0" />
            <span>
              Server error — retrying automatically (attempt {retryBanner.attempt}/{retryBanner.attempt + retryBanner.remaining})…
              next retry in 5 s
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => { retryAbortRef.current?.abort(); setRetryBanner(null); }}
          >
            Cancel
          </Button>
        </div>
      )}

      {/* ── Server error banner ───────────────────────────────────────────── */}
      {serverError && (
        <div className="flex items-start justify-between gap-3 p-3 bg-red-50 border border-red-200 rounded-xl">
          <div className="flex items-start gap-2 text-sm text-red-800">
            <WifiOff size={15} className="mt-0.5 shrink-0" />
            <span>{serverError}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => setServerError(null)}>Dismiss</Button>
        </div>
      )}

      {/* ── Page header ───────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Calculator size={22} className="text-[#1E3A5F]" />
          <h1 className="text-xl font-bold text-gray-900">Quantity Takeoff</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" leftIcon={<Download size={14} />} onClick={downloadTemplate}>
            Download Template
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload size={14} />}
            onClick={() => { resetImport(); setImportModal(true); }}
          >
            Import
          </Button>
          <Button size="sm" leftIcon={<Plus size={14} />} onClick={addRow}>Add Row</Button>
        </div>
      </div>

      {/* ── Takeoff table ─────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#1E3A5F] text-white">
              <tr>
                {["Description", "Type", "Length / A", "Width / B", "Height / C", "Count N", "Unit", "Result", ""].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-2 py-1.5 w-44">
                    <input
                      value={row.description}
                      onChange={(e) => update(row.id, { description: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                      placeholder="Item description"
                    />
                  </td>
                  <td className="px-2 py-1.5 w-44">
                    <select
                      value={row.type}
                      onChange={(e) => update(row.id, { type: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    >
                      {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </td>
                  {(["length", "width", "height"] as const).map((field) => (
                    <td key={field} className="px-2 py-1.5 w-24">
                      <input
                        type="number"
                        value={row[field]}
                        onChange={(e) => update(row.id, { [field]: e.target.value })}
                        disabled={field === "height" && ["AREA", "LENGTH", "COUNT"].includes(row.type)}
                        className="w-full px-2 py-1 text-xs border border-gray-200 rounded text-right focus:outline-none focus:ring-1 focus:ring-[#1E3A5F] disabled:bg-gray-100"
                        placeholder="0.00"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5 w-20">
                    <input
                      type="number"
                      value={row.count}
                      onChange={(e) => update(row.id, { count: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded text-right focus:outline-none focus:ring-1 focus:ring-[#1E3A5F]"
                    />
                  </td>
                  <td className="px-2 py-1.5 w-20">
                    <select
                      value={row.unit}
                      onChange={(e) => update(row.id, { unit: e.target.value })}
                      className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white focus:outline-none"
                    >
                      {UNITS.map((u) => <option key={u}>{u}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-1.5 text-right font-semibold text-[#1E3A5F] w-28 whitespace-nowrap">
                    {formatNumber(calcResult(row))} {row.unit}
                  </td>
                  <td className="px-2 py-1.5">
                    <button
                      onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                      className="p-1 text-red-400 hover:text-red-600 rounded transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-[#1E3A5F]/5 font-bold">
                <td colSpan={7} className="px-3 py-2 text-sm text-right text-[#1E3A5F]">TOTAL</td>
                <td className="px-3 py-2 text-right text-sm text-[#1E3A5F]">{formatNumber(total)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="text-xs text-gray-400 space-y-1">
        <p><strong>Volume:</strong> L × W × H × N</p>
        <p><strong>Area:</strong> L × W × N</p>
        <p><strong>Blockwork:</strong> L × H − Openings (Width) × N</p>
      </div>

      {/* ── Import Modal ──────────────────────────────────────────────────── */}
      <Modal
        open={importModal}
        onClose={() => { if (!importParsed) { setImportModal(false); resetImport(); } }}
        title="Import Quantity Takeoff"
        size="lg"
        footer={
          importParsed ? (
            <>
              <Button variant="outline" onClick={resetImport}>Re-upload</Button>
              <Button variant="outline" onClick={() => { setImportModal(false); resetImport(); }}>Cancel</Button>
              <Button
                onClick={handleImportConfirm}
                disabled={importRows.filter((r) => !r.error).length === 0}
              >
                Add {importRows.filter((r) => !r.error).length} rows to table
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => { setImportModal(false); resetImport(); }}>Close</Button>
          )
        }
      >
        {!importParsed ? (
          /* ── file picker ── */
          <div>
            {importError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            <label
              htmlFor="takeoff-import-file"
              className="block border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-[#1E3A5F] hover:bg-blue-50 transition-colors"
            >
              <Upload size={36} className="mx-auto text-gray-400 mb-3" />
              <div className="text-gray-700 font-medium">
                {importFile ? importFile.name : "Click to upload Excel or CSV file"}
              </div>
              <div className="text-sm text-gray-400 mt-1">Supports .xlsx, .xls, .csv</div>
              <div className="text-xs text-gray-400 mt-3">
                Expected columns: Description | Type | Length (A) | Width (B) | Height (C) | Count (N) | Unit
              </div>
            </label>
            <input
              id="takeoff-import-file"
              key={fileInputKey}
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        ) : (
          /* ── preview ── */
          <div className="space-y-4">
            <div className="text-sm text-gray-600">
              File: <span className="font-medium">{importFile?.name}</span>
            </div>

            {/* stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-700">{importRows.length}</div>
                <div className="text-xs text-blue-600">Total Rows</div>
              </div>
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-700">{importRows.filter((r) => !r.error).length}</div>
                <div className="text-xs text-green-600">Valid Rows</div>
              </div>
              <div className="p-3 bg-red-50 rounded-lg text-center">
                <div className="text-2xl font-bold text-red-700">{importRows.filter((r) => !!r.error && r.error !== "empty").length}</div>
                <div className="text-xs text-red-600">Errors</div>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              Imported rows will be <strong>appended</strong> to the current table. Existing rows are kept.
            </div>

            {/* preview table */}
            <div>
              <div className="text-sm font-medium text-gray-700 mb-2">Preview (first 10 rows)</div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-gray-100">
                    <tr>
                      {["Description", "Type", "L", "W", "H", "N", "Unit", "Result"].map((h) => (
                        <th key={h} className="px-2 py-1.5 text-left text-gray-600 font-medium border border-gray-200">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.slice(0, 10).map((r, i) => {
                      const fakeRow: Row = { id: "", description: r.description, type: r.type, length: r.length, width: r.width, height: r.height, count: r.count || "1", unit: r.unit };
                      const result = calcResult(fakeRow);
                      return (
                        <tr key={i} className={r.error ? "bg-red-50" : "even:bg-gray-50"}>
                          <td className="px-2 py-1 border border-gray-200 max-w-[140px] truncate">{r.description || <span className="text-gray-400">—</span>}</td>
                          <td className="px-2 py-1 border border-gray-200">
                            <span className="text-xs bg-[#1E3A5F]/10 text-[#1E3A5F] px-1.5 py-0.5 rounded">{r.type}</span>
                          </td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.length || "—"}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.width  || "—"}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.height || "—"}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right">{r.count  || "1"}</td>
                          <td className="px-2 py-1 border border-gray-200">{r.unit}</td>
                          <td className="px-2 py-1 border border-gray-200 text-right font-semibold text-[#1E3A5F]">
                            {r.error ? (
                              <span className="text-red-500 flex items-center gap-1"><AlertTriangle size={11} /> error</span>
                            ) : (
                              <>{formatNumber(result)} {r.unit}</>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
