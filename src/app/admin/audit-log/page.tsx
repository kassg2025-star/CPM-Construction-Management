"use client";
import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";
import { History, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AuditLog {
  id: string; action: string; module: string; recordId?: string;
  oldValue?: unknown; newValue?: unknown; createdAt: string;
  user: { name: string; email: string };
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-green-100 text-green-700",
  UPDATE: "bg-blue-100 text-blue-700",
  DELETE: "bg-red-100 text-red-700",
  LOGIN: "bg-purple-100 text-purple-700",
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [moduleFilter, setModuleFilter] = useState("");

  const load = async () => {
    setLoading(true);
    const url = `/api/audit-log?page=${page}${moduleFilter ? `&module=${moduleFilter}` : ""}`;
    const r = await fetch(url);
    const d = await r.json();
    setLogs(d.data?.logs || []);
    setTotalPages(d.data?.pages || 1);
    setTotal(d.data?.total || 0);
    setLoading(false);
  };

  useEffect(() => { load(); }, [page, moduleFilter]);

  const modules = ["BOQ", "ACTIVITY", "PROGRESS", "DAILY_REPORT", "MATERIAL", "RFI", "DRAWING", "DOCUMENT", "VARIATION", "IPC", "RISK", "ISSUE", "NCR", "INCIDENT", "USER", "PROJECT"];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-[#1E3A5F] rounded-lg flex items-center justify-center">
          <History size={18} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Audit Trail</h1>
          <p className="text-sm text-gray-500">{total} records — every change is logged</p>
        </div>
      </div>

      {/* Module filter */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => { setModuleFilter(""); setPage(1); }}
          className={`px-3 py-1.5 text-xs rounded-full transition-colors ${!moduleFilter ? "bg-[#1E3A5F] text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
          All
        </button>
        {modules.map((m) => (
          <button key={m} onClick={() => { setModuleFilter(m); setPage(1); }}
            className={`px-3 py-1.5 text-xs rounded-full transition-colors ${moduleFilter === m ? "bg-[#1E3A5F] text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
            {m}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Timestamp</Th>
                <Th>User</Th>
                <Th>Action</Th>
                <Th>Module</Th>
                <Th>Record ID</Th>
                <Th>Changes</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td className="text-center py-8" colSpan={6}>Loading…</Td></Tr>
              ) : logs.length === 0 ? (
                <Tr><Td className="text-center py-10 text-gray-400" colSpan={6}>No audit records found.</Td></Tr>
              ) : logs.map((log) => (
                <Tr key={log.id}>
                  <Td className="text-xs text-gray-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</Td>
                  <Td>
                    <div className="text-sm font-medium text-gray-800">{log.user.name}</div>
                    <div className="text-xs text-gray-400">{log.user.email}</div>
                  </Td>
                  <Td>
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${ACTION_COLORS[log.action] || "bg-gray-100 text-gray-600"}`}>
                      {log.action}
                    </span>
                  </Td>
                  <Td>
                    <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{log.module}</span>
                  </Td>
                  <Td className="font-mono text-xs text-gray-400">{log.recordId?.substring(0, 12) || "—"}</Td>
                  <Td className="max-w-xs">
                    {log.action === "UPDATE" && log.oldValue && log.newValue ? (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-blue-600 hover:underline">View diff</summary>
                        <div className="mt-1 p-2 bg-gray-50 rounded text-gray-600 max-h-24 overflow-auto">
                          <div className="text-red-600">Before: {JSON.stringify(log.oldValue).substring(0, 100)}</div>
                          <div className="text-green-600">After: {JSON.stringify(log.newValue).substring(0, 100)}</div>
                        </div>
                      </details>
                    ) : (
                      <span className="text-xs text-gray-400">
                        {log.action === "CREATE" ? "Record created" : log.action === "DELETE" ? "Record deleted" : "—"}
                      </span>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">Page {page} of {totalPages} · {total} total records</div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" leftIcon={<ChevronLeft size={14} />} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button size="sm" variant="outline" rightIcon={<ChevronRight size={14} />} disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
