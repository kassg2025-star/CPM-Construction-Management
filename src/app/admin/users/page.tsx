"use client";
import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/input";
import { Table, Thead, Th, Tbody, Tr, Td } from "@/components/ui/table";
import { statusBadge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { Plus, Users } from "lucide-react";

interface User {
  id: string; name: string; email: string; role: string;
  isActive: boolean; createdAt: string;
}

const ROLES = [
  { value: "SUPER_ADMIN", label: "Super Admin" },
  { value: "PROJECT_MANAGER", label: "Project Manager" },
  { value: "SITE_ENGINEER", label: "Site Engineer" },
  { value: "PLANNING_ENGINEER", label: "Planning Engineer" },
  { value: "QUANTITY_SURVEYOR", label: "Quantity Surveyor" },
  { value: "QAQC_ENGINEER", label: "QA/QC Engineer" },
  { value: "HSE_OFFICER", label: "HSE Officer" },
  { value: "PROCUREMENT_OFFICER", label: "Procurement Officer" },
  { value: "STOREKEEPER", label: "Storekeeper" },
  { value: "ACCOUNTANT", label: "Accountant" },
  { value: "CONSULTANT", label: "Consultant" },
  { value: "CLIENT", label: "Client" },
  { value: "VIEWER", label: "Viewer" },
];

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-red-100 text-red-700",
  PROJECT_MANAGER: "bg-[#1E3A5F]/10 text-[#1E3A5F]",
  SITE_ENGINEER: "bg-blue-100 text-blue-700",
  PLANNING_ENGINEER: "bg-purple-100 text-purple-700",
  QUANTITY_SURVEYOR: "bg-green-100 text-green-700",
  QAQC_ENGINEER: "bg-yellow-100 text-yellow-700",
  HSE_OFFICER: "bg-orange-100 text-orange-700",
  CONSULTANT: "bg-teal-100 text-teal-700",
  CLIENT: "bg-gray-100 text-gray-700",
  VIEWER: "bg-gray-100 text-gray-600",
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "SITE_ENGINEER" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    const r = await fetch("/api/users");
    const d = await r.json();
    setUsers(d.data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    setError("");
    setSaving(true);
    const r = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await r.json();
    setSaving(false);
    if (d.success) {
      setAddModal(false);
      setForm({ name: "", email: "", password: "", role: "SITE_ENGINEER" });
      load();
    } else {
      setError(d.error || "Failed to create user");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">User Management</h1>
          <p className="text-sm text-gray-500">{users.length} users registered</p>
        </div>
        <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddModal(true)}>Add User</Button>
      </div>

      {/* Role distribution */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(
          users.reduce((acc, u) => { acc[u.role] = (acc[u.role] || 0) + 1; return acc; }, {} as Record<string, number>)
        ).map(([role, count]) => (
          <div key={role} className={`px-3 py-1.5 rounded-full text-xs font-medium ${ROLE_COLORS[role] || "bg-gray-100 text-gray-600"}`}>
            {role.replace(/_/g, " ")}: {count}
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Created</Th>
              </tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td className="text-center py-8" colSpan={5}>Loading…</Td></Tr>
              ) : users.length === 0 ? (
                <Tr><Td className="text-center py-10 text-gray-400" colSpan={5}>No users found.</Td></Tr>
              ) : users.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-[#1E3A5F] text-white rounded-full flex items-center justify-center text-sm font-semibold flex-shrink-0">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-gray-800">{u.name}</span>
                    </div>
                  </Td>
                  <Td className="text-sm text-gray-600">{u.email}</Td>
                  <Td>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[u.role] || "bg-gray-100 text-gray-600"}`}>
                      {u.role.replace(/_/g, " ")}
                    </span>
                  </Td>
                  <Td>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </Td>
                  <Td className="text-xs text-gray-400">{formatDate(u.createdAt)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add New User" size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button onClick={handleAdd} loading={saving}>Create User</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}
          <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required hint="Minimum 8 characters" />
          <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} options={ROLES} />
        </div>
      </Modal>
    </div>
  );
}
