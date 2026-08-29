"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Plus, FolderOpen, FileText } from "lucide-react";

const DOC_CATEGORIES = [
  "01 Contract", "02 BOQ", "03 Drawings", "04 Specifications", "05 RFIs",
  "06 Submittals", "07 Method Statements", "08 QA/QC", "09 HSE",
  "10 Daily Reports", "11 Weekly Reports", "12 Monthly Reports",
  "13 Correspondence", "14 Payments", "15 Variations", "16 Claims",
  "17 EOT", "18 As-Built", "19 Handover",
];

interface DocRecord {
  id: string; title: string; category: string; description?: string;
  version: string; status: string; uploadedBy?: string; createdAt: string;
  tags: string[];
}

export default function DocumentsPage() {
  const { project } = useProject();
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [form, setForm] = useState({ title: "", category: "01 Contract", description: "", version: "1.0", status: "DRAFT" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!project) return;
    setLoading(true);
    const url = `/api/documents?projectId=${project.id}${activeCategory !== "ALL" ? `&category=${encodeURIComponent(activeCategory)}` : ""}`;
    const r = await fetch(url);
    const d = await r.json();
    setDocs(d.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [project, activeCategory]);

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.id, ...form }),
    });
    setSaving(false);
    setAddModal(false);
    setForm({ title: "", category: "01 Contract", description: "", version: "1.0", status: "DRAFT" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Document Repository</h1>
          <p className="text-sm text-gray-500">{docs.length} documents · {project?.name}</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)}>Add Document</Button>
      </div>

      <div className="flex gap-6">
        {/* Category sidebar */}
        <div className="w-52 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-3 py-2.5 bg-[#1E3A5F] text-white text-xs font-semibold">
              Folders
            </div>
            <div className="divide-y divide-gray-100">
              <button
                onClick={() => setActiveCategory("ALL")}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-gray-50 transition-colors ${activeCategory === "ALL" ? "bg-blue-50 text-blue-700 font-semibold" : "text-gray-700"}`}
              >
                <FolderOpen size={12} /> All Documents
              </button>
              {DOC_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-gray-50 transition-colors ${activeCategory === cat ? "bg-blue-50 text-blue-700 font-semibold" : "text-gray-700"}`}
                >
                  <FolderOpen size={12} className="flex-shrink-0" />
                  <span className="truncate">{cat}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Document list */}
        <div className="flex-1 min-w-0">
          <Card>
            <CardContent className="p-0">
              <Table>
                <Thead>
                  <tr>
                    <Th>Title</Th>
                    <Th>Category</Th>
                    <Th>Version</Th>
                    <Th>Status</Th>
                    <Th>Date</Th>
                    <Th>Uploaded By</Th>
                  </tr>
                </Thead>
                <Tbody>
                  {loading ? (
                    <Tr><Td className="text-center py-8" colSpan={6}>Loading…</Td></Tr>
                  ) : docs.length === 0 ? (
                    <Tr><Td className="text-center py-10 text-gray-400" colSpan={6}>No documents in this folder.</Td></Tr>
                  ) : docs.map((d) => (
                    <Tr key={d.id}>
                      <Td>
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="text-[#1E3A5F] flex-shrink-0" />
                          <div>
                            <div className="text-sm font-medium text-gray-800">{d.title}</div>
                            {d.description && <div className="text-xs text-gray-400 truncate max-w-[200px]">{d.description}</div>}
                          </div>
                        </div>
                      </Td>
                      <Td className="text-xs text-gray-600">{d.category}</Td>
                      <Td>
                        <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">v{d.version}</span>
                      </Td>
                      <Td>{statusBadge(d.status)}</Td>
                      <Td className="text-xs">{formatDate(d.createdAt)}</Td>
                      <Td className="text-xs text-gray-500">{d.uploadedBy || "—"}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Document" size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Document Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <Select label="Category / Folder" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
            options={DOC_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Version" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
            <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={[
                { value: "DRAFT", label: "Draft" }, { value: "SUBMITTED", label: "Submitted" },
                { value: "APPROVED", label: "Approved" }, { value: "SUPERSEDED", label: "Superseded" },
              ]} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
