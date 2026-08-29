"use client";
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Settings, Save } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Settings size={22} className="text-[#1E3A5F]" />
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
      </div>

      <Card>
        <CardHeader><CardTitle>Company Settings</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Input label="Company Name" defaultValue="Professional Construction Co." />
          <Input label="Company Address" defaultValue="123 Construction Ave, Dubai, UAE" />
          <Input label="Company Logo URL" placeholder="https://..." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Financial Settings</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Select label="Currency" defaultValue="USD" options={[{ value: "USD", label: "USD — US Dollar" }, { value: "EUR", label: "EUR — Euro" }, { value: "AED", label: "AED — UAE Dirham" }, { value: "GBP", label: "GBP — British Pound" }]} />
          <Input label="Default VAT %" type="number" defaultValue="5" />
          <Input label="Default Retention %" type="number" defaultValue="5" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Notification Settings</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {[
            "Overdue RFIs", "Low stock alerts", "Overdue activities",
            "Safety incidents", "Pending approvals", "NCR raised",
          ].map((s) => (
            <label key={s} className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded text-[#1E3A5F]" />
              <span className="text-sm text-gray-700">{s}</span>
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Database Backup</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
            <div>
              <div className="text-sm font-medium text-green-800">Last Backup</div>
              <div className="text-xs text-green-600">Successful · {new Date().toLocaleDateString("en-GB")}</div>
            </div>
            <span className="text-green-600 text-sm font-medium">✓</span>
          </div>
          <Button variant="outline" size="sm">Trigger Manual Backup</Button>
        </CardContent>
      </Card>

      <Button leftIcon={<Save size={14} />}>Save Settings</Button>
    </div>
  );
}
