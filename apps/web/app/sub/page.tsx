"use client";

import { useState } from "react";
import type { Project } from "@vts/domain";
import { SubSidebar } from "../../components/sub-sidebar";
import { SubWorkbench } from "../../components/sub-workbench";

export default function SubPage() {
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  return (
    <div className="flex h-full">
      <SubSidebar
        activeProjectId={activeProject?.id ?? null}
        onSelectProject={(project) => setActiveProject(project)}
        onCreateProject={(project) => setActiveProject(project)}
      />

      <div className="min-h-0 flex-1">
        {activeProject ? (
          <SubWorkbench key={activeProject.id} project={activeProject} />
        ) : (
          <div className="flex h-full items-center justify-center text-slate/70">
            <div className="text-center">
              <p className="mb-2 text-lg font-medium">Select or create a project</p>
              <p className="text-sm">Upload a video and extract subtitles.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
