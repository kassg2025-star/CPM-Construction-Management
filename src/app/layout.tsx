import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { NotificationProvider } from "@/contexts/NotificationContext";

export const metadata: Metadata = {
  title: "CPM Platform — Construction Project Management",
  description: "Professional Construction Project Management Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <ProjectProvider>
            <NotificationProvider>
              {children}
            </NotificationProvider>
          </ProjectProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
