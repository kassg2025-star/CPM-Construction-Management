"use client";
import React from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "danger" | "info" | "orange" | "gray";

const variants: Record<Variant, string> = {
  default: "bg-gray-100 text-gray-700",
  success: "badge-green",
  warning: "badge-yellow",
  danger: "badge-red",
  info: "badge-blue",
  orange: "badge-orange",
  gray: "badge-gray",
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}

export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusBadge(status: string) {
  const map: Record<string, { label: string; variant: Variant }> = {
    ACTIVE: { label: "Active", variant: "success" },
    OPEN: { label: "Open", variant: "info" },
    CLOSED: { label: "Closed", variant: "gray" },
    DRAFT: { label: "Draft", variant: "gray" },
    PENDING: { label: "Pending", variant: "warning" },
    APPROVED: { label: "Approved", variant: "success" },
    REJECTED: { label: "Rejected", variant: "danger" },
    OVERDUE: { label: "Overdue", variant: "danger" },
    IN_PROGRESS: { label: "In Progress", variant: "info" },
    COMPLETED: { label: "Completed", variant: "success" },
    CRITICAL: { label: "Critical", variant: "danger" },
    HIGH: { label: "High", variant: "danger" },
    MEDIUM: { label: "Medium", variant: "warning" },
    LOW: { label: "Low", variant: "success" },
    SUBMITTED: { label: "Submitted", variant: "info" },
    ANSWERED: { label: "Answered", variant: "success" },
    NOT_STARTED: { label: "Not Started", variant: "gray" },
    UNDER_REVIEW: { label: "Under Review", variant: "warning" },
    SUPERSEDED: { label: "Superseded", variant: "gray" },
  };
  const cfg = map[status?.toUpperCase()] || { label: status, variant: "gray" as Variant };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
