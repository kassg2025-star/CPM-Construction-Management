import React from "react";
import { cn } from "@/lib/utils";

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: { value: number; label: string };
  color?: "navy" | "orange" | "green" | "red" | "yellow" | "blue";
  className?: string;
}

const colorMap = {
  navy: { bg: "bg-[#1E3A5F]", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
  orange: { bg: "bg-[#E8740C]", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
  green: { bg: "bg-emerald-600", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
  red: { bg: "bg-red-600", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
  yellow: { bg: "bg-yellow-500", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
  blue: { bg: "bg-blue-600", text: "text-white", sub: "text-white/70", icon: "bg-white/20 text-white" },
};

export function KPICard({ title, value, subtitle, icon, trend, color = "navy", className }: KPICardProps) {
  const c = colorMap[color];
  return (
    <div className={cn("kpi-card rounded-xl p-4 flex flex-col gap-3", c.bg, className)}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className={cn("text-xs font-medium uppercase tracking-wide", c.sub)}>{title}</div>
          <div className={cn("text-2xl font-bold mt-1 leading-tight", c.text)}>{value}</div>
          {subtitle && <div className={cn("text-xs mt-0.5", c.sub)}>{subtitle}</div>}
        </div>
        {icon && (
          <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0", c.icon)}>
            {icon}
          </div>
        )}
      </div>
      {trend && (
        <div className={cn("flex items-center gap-1 text-xs", c.sub)}>
          <span className={trend.value >= 0 ? "text-green-300" : "text-red-300"}>
            {trend.value >= 0 ? "▲" : "▼"} {Math.abs(trend.value).toFixed(1)}%
          </span>
          <span>{trend.label}</span>
        </div>
      )}
    </div>
  );
}
