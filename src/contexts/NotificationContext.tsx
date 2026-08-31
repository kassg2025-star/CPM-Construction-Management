"use client";
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  link?: string;
  projectId?: string | null;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

// Roles that have a notification bell in the UI and need the fetch.
const NOTIF_ROLES = [
  "SUPER_ADMIN",
  "PROJECT_MANAGER",
  "SITE_ENGINEER",
  "PLANNING_ENGINEER",
  "QUANTITY_SURVEYOR",
  "QAQC_ENGINEER",
  "HSE_OFFICER",
  "PROCUREMENT_OFFICER",
  "STOREKEEPER",
  "ACCOUNTANT",
];

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.data?.notifications ?? []);
        setUnreadCount(data.data?.unreadCount ?? 0);
      }
    } catch {
      // non-fatal — badge simply stays at 0
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Wait until auth resolves so we know the user's role.
    if (authLoading) return;

    // Viewer-tier roles have no notification bell in the UI.
    // Skip the fetch entirely to avoid a wasted DB round-trip.
    if (!user || !NOTIF_ROLES.includes(user.role)) {
      setLoading(false);
      return;
    }

    refresh();
  }, [authLoading, user, refresh]);

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, loading, refresh }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
}
