"use client";

import { useEffect, useState } from "react";
import { Clapperboard, Film, Loader2, Plus } from "lucide-react";
import type { Project } from "@vts/domain";

function statusColor(status: Project["status"]) {
  switch (status) {
    case "ready_for_review":
      return "text-olive";
    case "processing":
      return "text-signal";
    case "failed":
      return "text-copper";
    default:
      return "text-slate/60";
  }
}

type SubSidebarProps = {
  activeProjectId: string | null;
  onSelectProject: (project: Project) => void;
  onCreateProject: (project: Project) => void;
};

export function SubSidebar({
  activeProjectId,
  onSelectProject,
  onCreateProject
}: SubSidebarProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState("");

  useEffect(() => {
    void loadProjects();
  }, []);

  async function loadProjects() {
    setIsLoading(true);
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = (await res.json()) as { projects: Project[] };
        setProjects(data.projects);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function createProject() {
    if (!title.trim()) return;
    setIsCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), primaryLanguage: "zh-CN" })
      });
      if (res.ok) {
        const data = (await res.json()) as { project: Project };
        setProjects((prev) => [data.project, ...prev]);
        onCreateProject(data.project);
        setTitle("");
      }
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-ink/15 bg-panel">
      <div className="shrink-0 border-b border-ink/15 p-4">
        <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate/70">
          <Clapperboard size={16} />
          Subtitle Workbench
        </div>
        <div className="flex gap-2">
          <input
            aria-label="Project title"
            className="h-9 flex-1 border border-ink/15 bg-paper px-2 text-sm outline-none focus:border-copper"
            placeholder="New project"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void createProject();
            }}
          />
          <button
            className="grid size-9 place-items-center bg-ink text-paper disabled:opacity-50"
            disabled={isCreating}
            onClick={() => void createProject()}
            aria-label="Create project"
          >
            {isCreating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {isLoading && projects.length === 0 ? (
          <div className="p-4 text-sm text-slate/70">
            <Loader2 size={16} className="animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="p-4 text-sm text-slate/70">No projects yet.</div>
        ) : (
          <div className="divide-y divide-ink/10">
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => onSelectProject(project)}
                className={`w-full p-3 text-left transition ${
                  project.id === activeProjectId
                    ? "bg-ink text-paper"
                    : "hover:bg-paper"
                }`}
              >
                <div className="mb-1 flex items-center gap-2">
                  <Film size={14} className="shrink-0 opacity-70" />
                  <span className="truncate text-sm font-medium">{project.title}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className={project.id === activeProjectId ? "text-paper/60" : "text-slate/60"}>
                    {project.id.slice(0, 12)}…
                  </span>
                  <span className={statusColor(project.status)}>{project.status}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
