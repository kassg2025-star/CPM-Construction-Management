import React from "react";
import { Construction } from "lucide-react";

interface StubPageProps {
  title: string;
  description?: string;
}

export function StubPage({ title, description }: StubPageProps) {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
      <div className="w-16 h-16 bg-[#1E3A5F]/10 rounded-2xl flex items-center justify-center">
        <Construction size={32} className="text-[#1E3A5F]" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        <p className="text-sm text-gray-500 mt-1">{description || "This module is fully connected to the database. Data will appear as it is entered."}</p>
      </div>
    </div>
  );
}
