"use client";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, FileText, ClipboardList, BarChart2, TrendingUp,
  Users, Wrench, Package, ShoppingCart, Folder, Image, AlertTriangle,
  Shield, DollarSign, CreditCard, GitBranch, FileWarning, Clock,
  Target, MessageSquare, Camera, CheckSquare, Bell, Settings,
  History, Building2, ChevronDown, ChevronRight, Menu, X, Bot,
  Search, HardHat, Calculator
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  children?: NavItem[];
}

const navGroups: { group: string; items: NavItem[] }[] = [
  {
    group: "Operations",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
      { href: "/admin/control-center", label: "Control Center", icon: <Target size={16} /> },
    ],
  },
  {
    group: "Project",
    items: [
      { href: "/admin/project", label: "Project Info", icon: <Building2 size={16} /> },
      { href: "/admin/contract", label: "Contract", icon: <FileText size={16} /> },
      { href: "/admin/boq", label: "BOQ", icon: <ClipboardList size={16} /> },
      { href: "/admin/takeoff", label: "Quantity Takeoff", icon: <Calculator size={16} /> },
      { href: "/admin/wbs", label: "WBS", icon: <GitBranch size={16} /> },
    ],
  },
  {
    group: "Planning",
    items: [
      { href: "/admin/schedule", label: "Schedule", icon: <BarChart2 size={16} /> },
      { href: "/admin/progress", label: "Progress", icon: <TrendingUp size={16} /> },
      { href: "/admin/daily-reports", label: "Daily Reports", icon: <FileText size={16} /> },
    ],
  },
  {
    group: "Resources",
    items: [
      { href: "/admin/labor", label: "Labor", icon: <Users size={16} /> },
      { href: "/admin/equipment", label: "Equipment", icon: <Wrench size={16} /> },
      { href: "/admin/materials", label: "Materials", icon: <Package size={16} /> },
      { href: "/admin/procurement", label: "Procurement", icon: <ShoppingCart size={16} /> },
    ],
  },
  {
    group: "Documents",
    items: [
      { href: "/admin/drawings", label: "Drawings", icon: <Folder size={16} /> },
      { href: "/admin/documents", label: "Documents", icon: <FileText size={16} /> },
      { href: "/admin/rfi", label: "RFI", icon: <MessageSquare size={16} /> },
      { href: "/admin/submittals", label: "Submittals", icon: <ClipboardList size={16} /> },
      { href: "/admin/photos", label: "Photos", icon: <Camera size={16} /> },
    ],
  },
  {
    group: "Quality & Safety",
    items: [
      { href: "/admin/qaqc", label: "QA/QC", icon: <CheckSquare size={16} /> },
      { href: "/admin/hse", label: "HSE", icon: <HardHat size={16} /> },
      { href: "/admin/snags", label: "Punch List", icon: <AlertTriangle size={16} /> },
    ],
  },
  {
    group: "Commercial",
    items: [
      { href: "/admin/cost", label: "Cost Control", icon: <DollarSign size={16} /> },
      { href: "/admin/cashflow", label: "Cash Flow", icon: <TrendingUp size={16} /> },
      { href: "/admin/ipc", label: "IPC / Payment", icon: <CreditCard size={16} /> },
      { href: "/admin/variations", label: "Variations", icon: <FileWarning size={16} /> },
      { href: "/admin/claims", label: "Claims", icon: <FileText size={16} /> },
      { href: "/admin/eot", label: "EOT", icon: <Clock size={16} /> },
    ],
  },
  {
    group: "Management",
    items: [
      { href: "/admin/risks", label: "Risks", icon: <AlertTriangle size={16} /> },
      { href: "/admin/issues", label: "Issues", icon: <AlertTriangle size={16} /> },
      { href: "/admin/meetings", label: "Meetings", icon: <MessageSquare size={16} /> },
      { href: "/admin/reports", label: "Reports", icon: <FileText size={16} /> },
    ],
  },
  {
    group: "System",
    items: [
      { href: "/admin/users", label: "Users", icon: <Users size={16} /> },
      { href: "/admin/audit-log", label: "Audit Log", icon: <History size={16} /> },
      { href: "/admin/settings", label: "Settings", icon: <Settings size={16} /> },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-white/10">
        <div className="w-8 h-8 bg-[#E8740C] rounded-lg flex items-center justify-center flex-shrink-0">
          <HardHat size={18} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <div className="text-white font-bold text-sm leading-tight">CPM Platform</div>
            <div className="text-white/50 text-xs">Construction Management</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {navGroups.map((group) => (
          <div key={group.group}>
            {!collapsed && (
              <div className="px-2 mb-1 text-[10px] uppercase font-semibold text-white/40 tracking-wider">
                {group.group}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors",
                    isActive(item.href)
                      ? "sidebar-active text-white bg-white/15"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="flex-shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.badge && (
                    <span className="ml-auto bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* AI Assistant shortcut */}
      <div className="px-2 pb-3 border-t border-white/10 pt-3">
        <Link
          href="/admin/ai-assistant"
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm text-white/70 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Bot size={16} />
          {!collapsed && <span>AI Assistant</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-[#1E3A5F] text-white rounded-md"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle sidebar"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 h-screen bg-[#1E3A5F] z-40 transition-all duration-200 flex flex-col",
          collapsed ? "w-14" : "w-60",
          "lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <SidebarContent />
        {/* Collapse toggle (desktop) */}
        <button
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-white border border-gray-200 rounded-full items-center justify-center shadow-sm hover:bg-gray-50 transition-colors"
          onClick={() => setCollapsed(!collapsed)}
          aria-label="Toggle sidebar collapse"
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} className="rotate-90" />}
        </button>
      </aside>
    </>
  );
}
