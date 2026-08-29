"use client";
import React, { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { HardHat, LayoutDashboard, TrendingUp, Calendar, Folder, FileText, Camera, BarChart2, LogOut } from "lucide-react";

const navItems = [
  { href: "/viewer/dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
  { href: "/viewer/progress", label: "Progress", icon: <TrendingUp size={16} /> },
  { href: "/viewer/schedule", label: "Schedule", icon: <Calendar size={16} /> },
  { href: "/viewer/drawings", label: "Drawings", icon: <Folder size={16} /> },
  { href: "/viewer/documents", label: "Documents", icon: <FileText size={16} /> },
  { href: "/viewer/reports", label: "Reports", icon: <BarChart2 size={16} /> },
  { href: "/viewer/photos", label: "Photos", icon: <Camera size={16} /> },
];

export default function ViewerLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1E3A5F]">
        <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="bg-[#1E3A5F] text-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#E8740C] rounded-lg flex items-center justify-center">
              <HardHat size={16} />
            </div>
            <span className="font-bold text-sm">CPM Platform</span>
            <span className="text-white/40 text-xs ml-2">Viewer Portal</span>
          </div>
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${pathname === item.href ? "bg-white/20 text-white" : "text-white/70 hover:text-white hover:bg-white/10"}`}
              >
                {item.icon} {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div className="text-xs text-white/60">{user.name} · {user.role}</div>
            <button onClick={logout} className="p-1.5 hover:bg-white/10 rounded-md text-white/70 hover:text-white">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
