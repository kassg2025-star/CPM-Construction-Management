import React from "react";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showValue?: boolean;
  size?: "sm" | "md" | "lg";
  color?: "blue" | "green" | "orange" | "red" | "yellow";
  className?: string;
}

const colors = {
  blue: "bg-[#1E3A5F]",
  green: "bg-green-500",
  orange: "bg-[#E8740C]",
  red: "bg-red-500",
  yellow: "bg-yellow-400",
};

const heights = { sm: "h-1.5", md: "h-2.5", lg: "h-4" };

export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  size = "md",
  color = "blue",
  className,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const barColor = pct < 30 ? "red" : pct < 70 ? "yellow" : color;

  return (
    <div className={cn("w-full", className)}>
      {(label || showValue) && (
        <div className="flex justify-between mb-1 text-xs text-gray-600">
          {label && <span>{label}</span>}
          {showValue && <span className="font-medium">{pct.toFixed(1)}%</span>}
        </div>
      )}
      <div className={cn("w-full bg-gray-200 rounded-full overflow-hidden", heights[size])}>
        <div
          className={cn("h-full rounded-full transition-all duration-300", colors[barColor])}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={max}
        />
      </div>
    </div>
  );
}
