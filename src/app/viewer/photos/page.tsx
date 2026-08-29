"use client";
import React, { useEffect, useState } from "react";
import { useProject } from "@/contexts/ProjectContext";
import { formatDate } from "@/lib/utils";
import { Camera } from "lucide-react";

interface Photo {
  id: string; caption?: string; location?: string; takenAt: string; category: string;
}

export default function ViewerPhotos() {
  const { project } = useProject();
  const [photos, setPhotos] = useState<Photo[]>([]);

  useEffect(() => {
    if (!project) return;
    fetch(`/api/photos?projectId=${project.id}`)
      .then((r) => r.json())
      .then((d) => setPhotos(d.data || []));
  }, [project]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Project Photos</h1>
      {photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400">
          <Camera size={40} className="mb-2 opacity-50" />
          <p>No photos uploaded yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {photos.map((p) => (
            <div key={p.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="h-40 bg-gray-100 flex items-center justify-center">
                <Camera size={32} className="text-gray-300" />
              </div>
              <div className="p-2.5">
                <div className="text-xs font-medium text-gray-800 truncate">{p.caption || "No caption"}</div>
                <div className="text-xs text-gray-400 mt-0.5">{formatDate(p.takenAt)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
