"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatDate } from "@/lib/utils";
import { Building2, Save, Plus } from "lucide-react";

interface ProjectForm {
  name: string; projectCode: string; client: string; contractor: string;
  consultant: string; location: string; projectManager: string;
  startDate: string; completionDate: string; contractDuration: string;
}

const empty: ProjectForm = {
  name: "", projectCode: "", client: "", contractor: "", consultant: "",
  location: "", projectManager: "", startDate: "", completionDate: "", contractDuration: "365",
};

export default function ProjectPage() {
  const { project, refresh } = useProject();
  const [editing, setEditing] = useState(false);
  const [createModal, setCreateModal] = useState(false);
  const [form, setForm] = useState<ProjectForm>(empty);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (project) {
      setForm({
        name: project.name, projectCode: project.projectCode,
        client: project.client, contractor: project.contractor,
        consultant: project.consultant || "", location: project.location,
        projectManager: project.projectManager,
        startDate: project.startDate?.toString().split("T")[0] || "",
        completionDate: project.completionDate?.toString().split("T")[0] || "",
        contractDuration: "365",
      });
    }
  }, [project]);

  const f = (key: keyof ProjectForm) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  const handleSave = async () => {
    if (!project) return;
    setSaving(true); setError("");
    const r = await fetch(`/api/project/${project.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, contractDuration: parseInt(form.contractDuration) }),
    });
    setSaving(false);
    if (r.ok) { setEditing(false); setSaved(true); await refresh(); setTimeout(() => setSaved(false), 3000); }
    else setError("Failed to save changes");
  };

  const handleCreate = async () => {
    setSaving(true); setError("");
    const r = await fetch("/api/project", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, contractDuration: parseInt(form.contractDuration) }),
    });
    const d = await r.json();
    setSaving(false);
    if (d.success) { setCreateModal(false); setForm(empty); await refresh(); }
    else setError(d.error || "Failed to create project");
  };

  if (!project) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <Building2 size={48} className="text-gray-300" />
      <p className="text-gray-500">No project yet.</p>
      <Button leftIcon={<Plus size={14} />} onClick={() => setCreateModal(true)}>Create Project</Button>
      <CreateModal open={createModal} onClose={() => setCreateModal(false)} form={form} setForm={setForm} f={f} saving={saving} error={error} onSubmit={handleCreate} />
    </div>
  );

  const fields: { label: string; key: keyof ProjectForm; type?: string }[] = [
    { label: "Project Name", key: "name" }, { label: "Project Code", key: "projectCode" },
    { label: "Client", key: "client" }, { label: "Contractor", key: "contractor" },
    { label: "Consultant", key: "consultant" }, { label: "Location", key: "location" },
    { label: "Project Manager", key: "projectManager" }, { label: "Contract Duration (days)", key: "contractDuration", type: "number" },
    { label: "Start Date", key: "startDate", type: "date" }, { label: "Completion Date", key: "completionDate", type: "date" },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#1E3A5F] rounded-xl flex items-center justify-center">
            <Building2 size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Project Information</h1>
            <p className="text-sm text-gray-500">{project.projectCode}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <><Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            <Button leftIcon={<Save size={14} />} onClick={handleSave} loading={saving}>Save Changes</Button></>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
          )}
        </div>
      </div>

      {saved && <div className="p-3 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">✅ Project information saved.</div>}
      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

      <Card>
        <CardHeader><CardTitle>Project Details</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            {fields.map((fld) => (
              <div key={fld.key}>
                {editing ? (
                  <Input label={fld.label} type={fld.type || "text"} {...f(fld.key)} />
                ) : (
                  <div>
                    <div className="text-xs font-medium text-gray-500 mb-0.5">{fld.label}</div>
                    <div className="text-sm text-gray-900">
                      {fld.type === "date" ? formatDate(form[fld.key]) : form[fld.key] || "—"}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <CreateModal open={createModal} onClose={() => setCreateModal(false)} form={form} setForm={setForm} f={f} saving={saving} error={error} onSubmit={handleCreate} />
    </div>
  );
}

function CreateModal({ open, onClose, form, setForm, f, saving, error, onSubmit }: {
  open: boolean; onClose: () => void; form: ProjectForm;
  setForm: (f: ProjectForm) => void;
  f: (k: keyof ProjectForm) => { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void };
  saving: boolean; error: string; onSubmit: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Create New Project" size="lg"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={onSubmit} loading={saving}>Create Project</Button></>}>
      {error && <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-sm">{error}</div>}
      <div className="grid grid-cols-2 gap-4">
        <Input label="Project Name" required {...f("name")} />
        <Input label="Project Code" required {...f("projectCode")} />
        <Input label="Client" required {...f("client")} />
        <Input label="Contractor" required {...f("contractor")} />
        <Input label="Consultant" {...f("consultant")} />
        <Input label="Location" required {...f("location")} />
        <Input label="Project Manager" required {...f("projectManager")} />
        <Input label="Contract Duration (days)" type="number" {...f("contractDuration")} />
        <Input label="Start Date" type="date" required {...f("startDate")} />
        <Input label="Completion Date" type="date" required {...f("completionDate")} />
      </div>
    </Modal>
  );
}
