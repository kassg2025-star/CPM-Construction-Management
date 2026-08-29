"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        const viewerRoles = ["CLIENT", "CONSULTANT", "VIEWER"];
        router.replace(viewerRoles.includes(user.role) ? "/viewer/dashboard" : "/admin/dashboard");
      } else {
        router.replace("/login");
      }
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1E3A5F]">
      <div className="text-white text-center">
        <div className="w-12 h-12 border-3 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <div className="text-sm opacity-70">Loading CPM Platform…</div>
      </div>
    </div>
  );
}
