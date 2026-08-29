type ClassValue = string | undefined | null | false | 0;

export function cn(...inputs: ClassValue[]): string {
  return inputs.filter(Boolean).join(" ");
}

export function formatCurrency(value: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function daysBetween(start: Date | string, end: Date | string): number {
  const s = new Date(start);
  const e = new Date(end);
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
}

export function daysOverdue(dueDate: Date | string): number {
  const due = new Date(dueDate);
  const now = new Date();
  const diff = Math.round((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: "green",
    OPEN: "blue",
    CLOSED: "gray",
    DRAFT: "gray",
    PENDING: "yellow",
    APPROVED: "green",
    REJECTED: "red",
    OVERDUE: "red",
    IN_PROGRESS: "blue",
    COMPLETED: "green",
    CRITICAL: "red",
    HIGH: "red",
    MEDIUM: "yellow",
    LOW: "green",
  };
  return map[status?.toUpperCase()] || "gray";
}

export function calcCPI(ev: number, ac: number): number {
  return ac === 0 ? 1 : ev / ac;
}

export function calcSPI(ev: number, pv: number): number {
  return pv === 0 ? 1 : ev / pv;
}

export function calcEAC(bac: number, cpi: number): number {
  return cpi === 0 ? bac : bac / cpi;
}

export function calcETC(eac: number, ac: number): number {
  return eac - ac;
}

export function calcVAC(bac: number, eac: number): number {
  return bac - eac;
}

export function generateId(prefix = ""): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${timestamp}${random}`;
}

export function truncate(str: string, len = 50): string {
  if (!str) return "";
  return str.length > len ? str.substring(0, len) + "…" : str;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function riskScore(probability: string, impact: string): number {
  const scale: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };
  return (scale[probability] || 1) * (scale[impact] || 1);
}

export function riskLevel(score: number): string {
  if (score >= 6) return "CRITICAL";
  if (score >= 4) return "HIGH";
  if (score >= 2) return "MEDIUM";
  return "LOW";
}
