"use client";
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

interface Project {
  id: string;
  name: string;
  projectCode: string;
  client: string;
  contractor: string;
  consultant: string;
  location: string;
  projectManager: string;
  startDate: string;
  completionDate: string;
  contractDuration: number;
  status: string;
  contract?: {
    originalValue: number;
    valueIncludingVat: number;
  };
}

interface ProjectContextType {
  project: Project | null;
  projects: Project[];
  loading: boolean;
  selectProject: (id: string) => void;
  refresh: () => Promise<void>;
}

const ProjectContext = createContext<ProjectContextType | null>(null);

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/project");
      if (res.ok) {
        const data = await res.json();
        const list: Project[] = data.data || [];
        setProjects(list);
        if (list.length > 0 && !project) {
          const stored =
            typeof window !== "undefined"
              ? localStorage.getItem("selectedProjectId")
              : null;
          const found = stored ? list.find((p) => p.id === stored) : null;
          setProject(found || list[0]);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const selectProject = (id: string) => {
    const found = projects.find((p) => p.id === id);
    if (found) {
      setProject(found);
      if (typeof window !== "undefined") {
        localStorage.setItem("selectedProjectId", id);
      }
    }
  };

  return (
    <ProjectContext.Provider value={{ project, projects, loading, selectProject, refresh }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used inside ProjectProvider");
  return ctx;
}
