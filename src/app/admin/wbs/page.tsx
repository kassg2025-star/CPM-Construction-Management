"use client";
import React, { useEffect, useState, useCallback } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import {
  Plus, ChevronRight, ChevronDown, Layers, Edit2, Trash2,
  FolderOpen, Folder, AlertCircle,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WBSNode {
  id: string;
  projectId: string;
  parentId: string | null;
  code: string;
  name: string;
  level: number;
  sortOrder: number;
  description: string | null;
  createdAt: string;
  _count: { activities: number; boqItems: number; children: number };
}

interface TreeNode extends WBSNode {
  children: TreeNode[];
}

interface FormState {
  parentId: string | null;
  parentName: string;
  code: string;
  name: string;
  description: string;
}

const emptyForm = (parentId: string | null = null, parentName = ""): FormState => ({
  parentId,
  parentName,
  code: "",
  name: "",
  description: "",
});

// ─── Tree builder ─────────────────────────────────────────────────────────────

function buildTree(nodes: WBSNode[]): TreeNode[] {
  const map = new Map<string, TreeNode>();
  nodes.forEach((n) => map.set(n.id, { ...n, children: [] }));
  const roots: TreeNode[] = [];
  nodes.forEach((n) => {
    const node = map.get(n.id)!;
    if (n.parentId && map.has(n.parentId)) {
      map.get(n.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

// ─── Level badge colours ──────────────────────────────────────────────────────

const LEVEL_COLORS: Record<number, string> = {
  1: "bg-[#1E3A5F] text-white",
  2: "bg-[#E8740C] text-white",
  3: "bg-blue-100 text-blue-800",
  4: "bg-gray-100 text-gray-700",
};
const levelColor = (l: number) => LEVEL_COLORS[l] ?? LEVEL_COLORS[4];
const levelLabel = (l: number) => `L${l}`;

// ─── Recursive tree row ───────────────────────────────────────────────────────

interface TreeRowProps {
  node: TreeNode;
  expanded: Set<string>;
  toggleExpand: (id: string) => void;
  onAddChild: (node: TreeNode) => void;
  onEdit: (node: TreeNode) => void;
  onDelete: (node: TreeNode) => void;
}

function TreeRow({ node, expanded, toggleExpand, onAddChild, onEdit, onDelete }: TreeRowProps) {
  const isExpanded = expanded.has(node.id);
  const hasChildren = node.children.length > 0;
  const indent = (node.level - 1) * 20;

  return (
    <>
      <tr className={`border-b border-gray-100 hover:bg-gray-50 ${node.level === 1 ? "bg-[#1E3A5F]/5" : ""}`}>
        {/* Expand / collapse */}
        <td className="px-3 py-2.5 w-8">
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(node.id)}
              className="text-gray-400 hover:text-gray-700 transition-colors"
              aria-label={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="w-3.5 inline-block" />
          )}
        </td>

        {/* Code */}
        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-[#1E3A5F]" style={{ paddingLeft: indent + 12 }}>
          {node.code}
        </td>

        {/* Name */}
        <td className="px-3 py-2.5">
          <div className="flex items-center gap-2">
            {hasChildren
              ? <FolderOpen size={14} className="text-[#E8740C] flex-shrink-0" />
              : <Folder size={14} className="text-gray-400 flex-shrink-0" />
            }
            <span className={`text-sm ${node.level === 1 ? "font-bold text-[#1E3A5F]" : node.level === 2 ? "font-semibold text-gray-800" : "text-gray-700"}`}>
              {node.name}
            </span>
          </div>
          {node.description && (
            <div className="text-xs text-gray-400 ml-6 mt-0.5 truncate max-w-xs">{node.description}</div>
          )}
        </td>

        {/* Level badge */}
        <td className="px-3 py-2.5">
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${levelColor(node.level)}`}>
            {levelLabel(node.level)}
          </span>
        </td>

        {/* Linked counts */}
        <td className="px-3 py-2.5 text-xs text-gray-500 text-center">
          {node._count.activities > 0 ? (
            <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">
              {node._count.activities} act.
            </span>
          ) : "—"}
        </td>
        <td className="px-3 py-2.5 text-xs text-gray-500 text-center">
          {node._count.boqItems > 0 ? (
            <span className="inline-flex items-center gap-1 bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded">
              {node._count.boqItems} BOQ
            </span>
          ) : "—"}
        </td>

        {/* Actions */}
        <td className="px-3 py-2.5">
          <div className="flex items-center gap-1">
            <button
              onClick={() => onAddChild(node)}
              className="p-1 text-gray-400 hover:text-[#1E3A5F] hover:bg-blue-50 rounded transition-colors"
              title="Add child node"
            >
              <Plus size={13} />
            </button>
            <button
              onClick={() => onEdit(node)}
              className="p-1 text-gray-400 hover:text-[#E8740C] hover:bg-orange-50 rounded transition-colors"
              title="Edit node"
            >
              <Edit2 size={13} />
            </button>
            <button
              onClick={() => onDelete(node)}
              className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              title="Delete node"
              disabled={node._count.children > 0}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </td>
      </tr>

      {/* Recursively render children when expanded */}
      {isExpanded &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            expanded={expanded}
            toggleExpand={toggleExpand}
            onAddChild={onAddChild}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function WBSPage() {
  const { project } = useProject();
  const [nodes, setNodes] = useState<WBSNode[]>([]);
  const [tree, setTree] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Modals
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState<WBSNode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WBSNode | null>(null);

  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // ── Load ────────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    if (!project) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/wbs?projectId=${project.id}`);
      const d = await r.json();
      const list: WBSNode[] = d.data || [];
      setNodes(list);
      setTree(buildTree(list));
      // Auto-expand level-1 nodes on first load
      setExpanded((prev) => {
        if (prev.size > 0) return prev;
        const lvl1 = new Set(list.filter((n) => n.level === 1).map((n) => n.id));
        return lvl1;
      });
    } finally {
      setLoading(false);
    }
  }, [project]);

  useEffect(() => { load(); }, [load]);

  // ── Expand / collapse ───────────────────────────────────────────────────────

  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const expandAll = () => setExpanded(new Set(nodes.map((n) => n.id)));
  const collapseAll = () => setExpanded(new Set());

  // ── Add ──────────────────────────────────────────────────────────────────────

  const openAddRoot = () => {
    setForm(emptyForm(null, ""));
    setApiError(null);
    setAddModal(true);
  };

  const openAddChild = (node: TreeNode) => {
    setForm(emptyForm(node.id, `${node.code} — ${node.name}`));
    setApiError(null);
    setAddModal(true);
  };

  const handleAdd = async () => {
    if (!project) return;
    setSaving(true);
    setApiError(null);
    try {
      const r = await fetch("/api/wbs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          parentId: form.parentId ?? null,
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d.success) {
        setApiError(d.error || "Failed to create WBS node");
        return;
      }
      setAddModal(false);
      // Auto-expand the parent of the new node
      if (form.parentId) {
        setExpanded((prev) => new Set([...prev, form.parentId!]));
      }
      await load();
    } finally {
      setSaving(false);
    }
  };

  // ── Edit ─────────────────────────────────────────────────────────────────────

  const openEdit = (node: WBSNode) => {
    const parent = nodes.find((n) => n.id === node.parentId);
    setForm({
      parentId: node.parentId,
      parentName: parent ? `${parent.code} — ${parent.name}` : "",
      code: node.code,
      name: node.name,
      description: node.description ?? "",
    });
    setApiError(null);
    setEditModal(node);
  };

  const handleEdit = async () => {
    if (!editModal) return;
    setSaving(true);
    setApiError(null);
    try {
      const r = await fetch(`/api/wbs/${editModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || null,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d.success) {
        setApiError(d.error || "Failed to update WBS node");
        return;
      }
      setEditModal(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ───────────────────────────────────────────────────────────────────

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setApiError(null);
    try {
      const r = await fetch(`/api/wbs/${deleteTarget.id}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok || !d.success) {
        setApiError(d.error || "Failed to delete WBS node");
        return;
      }
      setDeleteTarget(null);
      await load();
    } finally {
      setDeleting(false);
    }
  };

  // ── Derived stats ─────────────────────────────────────────────────────────────

  const totalActivities = nodes.reduce((s, n) => s + n._count.activities, 0);
  const totalBOQ = nodes.reduce((s, n) => s + n._count.boqItems, 0);
  const maxLevel = nodes.reduce((max, n) => Math.max(max, n.level), 0);

  // ── Render ───────────────────────────────────────────────────────────────────

  if (!project) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        No project selected.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Work Breakdown Structure</h1>
          <p className="text-sm text-gray-500">
            {nodes.length} node{nodes.length !== 1 ? "s" : ""} ·{" "}
            {tree.length} root element{tree.length !== 1 ? "s" : ""} ·{" "}
            {maxLevel > 0 ? `${maxLevel} level${maxLevel !== 1 ? "s" : ""}` : "empty"} ·{" "}
            {project.name}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={expandAll} disabled={nodes.length === 0}>
            Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll} disabled={nodes.length === 0}>
            Collapse All
          </Button>
          <Button size="sm" leftIcon={<Plus size={14} />} onClick={openAddRoot}>
            Add Root Node
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Nodes", value: nodes.length, icon: <Layers size={16} /> },
          { label: "Root Nodes", value: tree.length, icon: <FolderOpen size={16} /> },
          { label: "Linked Activities", value: totalActivities, icon: <Layers size={16} /> },
          { label: "Linked BOQ Items", value: totalBOQ, icon: <Layers size={16} /> },
        ].map((c) => (
          <div key={c.label} className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-gray-400 mb-1">{c.icon}<span className="text-xs">{c.label}</span></div>
            <div className="text-2xl font-bold text-[#1E3A5F]">{c.value}</div>
          </div>
        ))}
      </div>

      {/* How-to hint when empty */}
      {!loading && nodes.length === 0 && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800 flex items-start gap-3">
          <Layers size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-semibold mb-1">Getting started with WBS</div>
            <ol className="list-decimal ml-4 space-y-0.5 text-blue-700">
              <li>Click <strong>Add Root Node</strong> to create Level 1 items (e.g. &ldquo;CIVIL WORKS&rdquo;, &ldquo;ELECTRICAL&rdquo;)</li>
              <li>Use the <strong>+</strong> button on any node to add child nodes beneath it</li>
              <li>Link activities and BOQ items to WBS nodes from the Schedule and BOQ modules</li>
            </ol>
          </div>
        </div>
      )}

      {/* Tree table */}
      <Card>
        <CardHeader className="pb-0">
          <CardTitle>WBS Tree</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="w-8 px-3 py-2.5" />
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600">Code</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600">Name / Description</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600">Level</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-gray-600">Activities</th>
                  <th className="px-3 py-2.5 text-center text-xs font-semibold text-gray-600">BOQ Items</th>
                  <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-gray-400">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin" />
                        Loading…
                      </div>
                    </td>
                  </tr>
                ) : tree.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-gray-400">
                      No WBS nodes yet. Click &ldquo;Add Root Node&rdquo; to build the structure.
                    </td>
                  </tr>
                ) : (
                  tree.map((node) => (
                    <TreeRow
                      key={node.id}
                      node={node}
                      expanded={expanded}
                      toggleExpand={toggleExpand}
                      onAddChild={openAddChild}
                      onEdit={openEdit}
                      onDelete={(n) => { setApiError(null); setDeleteTarget(n); }}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ── Add Modal ── */}
      <Modal
        open={addModal}
        onClose={() => { setAddModal(false); setApiError(null); }}
        title={form.parentId ? `Add Child Node under ${form.parentName}` : "Add Root Node"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => { setAddModal(false); setApiError(null); }}>
              Cancel
            </Button>
            <Button onClick={handleAdd} loading={saving} disabled={!form.code || !form.name}>
              Create Node
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {apiError && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              {apiError}
            </div>
          )}
          {form.parentId && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700">
              Parent: <strong>{form.parentName}</strong>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="WBS Code"
              placeholder="e.g. 1.2.3"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
            <div />
          </div>
          <Input
            label="Node Name"
            placeholder="e.g. Substructure Works"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Textarea
            label="Description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
          />
        </div>
      </Modal>

      {/* ── Edit Modal ── */}
      <Modal
        open={!!editModal}
        onClose={() => { setEditModal(null); setApiError(null); }}
        title="Edit WBS Node"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => { setEditModal(null); setApiError(null); }}>
              Cancel
            </Button>
            <Button onClick={handleEdit} loading={saving} disabled={!form.code || !form.name}>
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {apiError && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              {apiError}
            </div>
          )}
          {form.parentName && (
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
              Parent: <strong>{form.parentName}</strong>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="WBS Code"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
            <div />
          </div>
          <Input
            label="Node Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Textarea
            label="Description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
          />
        </div>
      </Modal>

      {/* ── Delete Confirm Modal ── */}
      <Modal
        open={!!deleteTarget}
        onClose={() => { setDeleteTarget(null); setApiError(null); }}
        title="Delete WBS Node"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => { setDeleteTarget(null); setApiError(null); }}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              Delete Node
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-3">
            {apiError && (
              <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                {apiError}
              </div>
            )}
            <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={16} className="text-red-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-red-800">
                Delete <strong>{deleteTarget.code} — {deleteTarget.name}</strong>?
                {deleteTarget._count.activities > 0 || deleteTarget._count.boqItems > 0 ? (
                  <p className="mt-1 text-red-700">
                    This node has {deleteTarget._count.activities} linked activit{deleteTarget._count.activities === 1 ? "y" : "ies"} and {deleteTarget._count.boqItems} BOQ item{deleteTarget._count.boqItems === 1 ? "" : "s"} — they will be detached (not deleted).
                  </p>
                ) : (
                  <p className="mt-1 text-red-700">This action cannot be undone.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
