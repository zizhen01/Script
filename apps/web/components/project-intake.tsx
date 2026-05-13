"use client";

import { useRef, useState } from "react";
import { Film, Globe, Loader2, Music, Plus, Subtitles, Upload, Video } from "lucide-react";
import type {
  Evidence,
  MediaAsset,
  ProcessingJob,
  Project,
  Scene,
  SourceMedia
} from "@vts/domain";

type ProjectIntakeProps = {
  initialProject: Project;
  initialJobs: ProcessingJob[];
  initialMedia: SourceMedia[];
  initialAssets: MediaAsset[];
  initialEvidence: Evidence[];
  initialScenes: Scene[];
  onPipelineComplete?: (payload: {
    project: Project;
    jobs: ProcessingJob[];
    media: SourceMedia[];
    assets: MediaAsset[];
    evidence: Evidence[];
    scenes: Scene[];
  }) => void;
  onProjectChange?: (project: Project) => void;
  onVideoPreviewReady?: (url: string) => void;
};

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ProjectIntake({
  initialProject,
  initialJobs,
  initialMedia,
  initialAssets,
  initialEvidence,
  initialScenes,
  onPipelineComplete,
  onProjectChange,
  onVideoPreviewReady
}: ProjectIntakeProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const [project, setProject] = useState(initialProject);
  const [jobs, setJobs] = useState(initialJobs);
  const [media, setMedia] = useState(initialMedia);
  const [assets, setAssets] = useState(initialAssets);
  const [evidence, setEvidence] = useState(initialEvidence);
  const [scenes, setScenes] = useState(initialScenes);
  const [title, setTitle] = useState("");
  const [primaryLanguage, setPrimaryLanguage] = useState("zh-CN");
  const [isCreating, setIsCreating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingSubtitle, setIsUploadingSubtitle] = useState(false);
  const [isSearchingSubtitles, setIsSearchingSubtitles] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function createProject() {
    if (!title.trim()) {
      setMessage("Add a project title first.");
      return;
    }

    setIsCreating(true);
    setMessage(null);

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title,
          primaryLanguage
        })
      });

      if (!response.ok) {
        throw new Error("Project creation failed");
      }

      const payload = (await response.json()) as { project: Project };
      setProject(payload.project);
      setJobs([]);
      setMedia([]);
      setAssets([]);
      setEvidence([]);
      setScenes([]);
      setTitle("");
      setMessage("Project shell created. Upload a clip to queue ingest.");
      onProjectChange?.(payload.project);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Project creation failed");
    } finally {
      setIsCreating(false);
    }
  }

  async function uploadSelectedFile(file: File) {
    setIsUploading(true);
    setMessage(null);
    const previewUrl = URL.createObjectURL(file);
    onVideoPreviewReady?.(previewUrl);

    try {
      const formData = new FormData();
      formData.set("file", file);

      const response = await fetch(`/api/projects/${project.id}/media`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const payload = (await response.json()) as {
        media: SourceMedia;
        jobs: ProcessingJob[];
        assets: MediaAsset[];
        evidence: Evidence[];
        scenes: Scene[];
      };

      setMedia((current) => [payload.media, ...current]);
      setJobs((current) => [...payload.jobs, ...current]);
      setAssets((current) => [...payload.assets, ...current]);
      setEvidence(payload.evidence);
      setScenes(payload.scenes);
      setProject((current) => ({
        ...current,
        durationMs: payload.media.durationMs ?? current.durationMs,
        status: payload.jobs.some((job) => job.status === "failed")
          ? "failed"
          : "ready_for_review"
      }));
      onPipelineComplete?.({
        project: {
          ...project,
          durationMs: payload.media.durationMs ?? project.durationMs,
          status: payload.jobs.some((job) => job.status === "failed")
            ? "failed"
            : "ready_for_review"
        },
        jobs: payload.jobs,
        media: [payload.media],
        assets: payload.assets,
        evidence: payload.evidence,
        scenes: payload.scenes
      });
      setMessage("Upload stored. Script draft is ready for review.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function uploadSelectedSubtitle(file: File) {
    setIsUploadingSubtitle(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("language", project.primaryLanguage);

      const response = await fetch(`/api/projects/${project.id}/subtitles`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error("Subtitle upload failed");
      }

      const payload = (await response.json()) as {
        media: SourceMedia;
        asset: MediaAsset;
        cueCount: number;
      };

      setMedia((current) => [payload.media, ...current]);
      setAssets((current) => [payload.asset, ...current]);
      setMessage(`Subtitle uploaded: ${payload.cueCount} cues parsed from ${file.name}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Subtitle upload failed");
    } finally {
      setIsUploadingSubtitle(false);
      if (subtitleInputRef.current) {
        subtitleInputRef.current.value = "";
      }
    }
  }

  async function searchOnlineSubtitles() {
    setIsSearchingSubtitles(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/projects/${project.id}/subtitles/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languages: [project.primaryLanguage] })
      });

      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        throw new Error(err.error ?? "Online subtitle search failed");
      }

      const payload = (await response.json()) as {
        results: Array<{
          provider: string;
          language: string;
          confidence: number;
        }>;
        downloaded?: {
          provider: string;
          language: string;
          media: SourceMedia;
          asset: MediaAsset;
        };
        message?: string;
      };

      if (payload.downloaded) {
        setMedia((current) => [payload.downloaded!.media, ...current]);
        setAssets((current) => [payload.downloaded!.asset, ...current]);
        setMessage(
          `Found & downloaded subtitle from ${payload.downloaded.provider} (${payload.downloaded.language})`
        );
      } else {
        setMessage(payload.message ?? "No subtitles found online");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Online subtitle search failed");
    } finally {
      setIsSearchingSubtitles(false);
    }
  }

  return (
    <section className="flex min-h-0 max-h-[42vh] flex-col overflow-hidden border border-ink/15 bg-paper">
      <div className="shrink-0 flex items-center justify-between border-b border-ink/10 p-3">
        <div>
          <h2 className="text-sm font-semibold">Project Intake</h2>
          <p className="text-xs text-slate/70">
            Upload · media · ASR · vision/OCR
          </p>
        </div>
        <Film size={16} />
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
        <div className="grid grid-cols-[1fr_96px_auto] gap-2">
          <input
            aria-label="Project title"
            className="h-10 border border-ink/15 bg-panel px-3 text-sm outline-none focus:border-copper"
            placeholder="New project title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <select
            aria-label="Primary language"
            className="h-10 border border-ink/15 bg-panel px-2 text-sm outline-none focus:border-copper"
            value={primaryLanguage}
            onChange={(event) => setPrimaryLanguage(event.target.value)}
          >
            <option value="zh-CN">zh-CN</option>
            <option value="en">en</option>
            <option value="ja">ja</option>
            <option value="ko">ko</option>
          </select>
          <button
            className="grid size-10 place-items-center bg-ink text-paper disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isCreating}
            onClick={createProject}
            aria-label="Create project"
          >
            {isCreating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          </button>
        </div>

        <div className="border border-ink/10 bg-panel p-3">
          <div className="mb-3 grid grid-cols-[1fr_auto] gap-2">
            <div>
              <div className="text-sm font-medium">{project.title}</div>
              <div className="font-mono text-xs text-slate/70">
                {project.id} · {project.status} · {project.primaryLanguage}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="inline-flex h-9 items-center gap-2 border border-ink/15 bg-paper px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isUploadingSubtitle}
                onClick={() => subtitleInputRef.current?.click()}
                title="Upload subtitle file (SRT, VTT, ASS)"
              >
                {isUploadingSubtitle ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Subtitles size={15} />
                )}
                Subtitle
              </button>
              <button
                className="inline-flex h-9 items-center gap-2 border border-ink/15 bg-paper px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isSearchingSubtitles || media.length === 0}
                onClick={() => void searchOnlineSubtitles()}
                title="Search subtitles online (OpenSubtitles, shooter.cn)"
              >
                {isSearchingSubtitles ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Globe size={15} />
                )}
                Search
              </button>
              <button
                className="inline-flex h-9 items-center gap-2 border border-ink/15 bg-paper px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Upload size={15} />
                )}
                Video
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            className="hidden"
            type="file"
            accept="video/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void uploadSelectedFile(file);
              }
            }}
          />
          <input
            ref={subtitleInputRef}
            className="hidden"
            type="file"
            accept=".srt,.vtt,.ass,.ssa"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void uploadSelectedSubtitle(file);
              }
            }}
          />

          <div className="space-y-2">
            {media.length === 0 ? (
              <div className="border border-dashed border-ink/20 p-3 text-sm text-slate/70">
                No source media yet.
              </div>
            ) : (
              media.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-[1fr_auto] gap-2 border border-ink/10 bg-paper p-2 text-xs"
                >
                  <span className="truncate">{item.originalFilename}</span>
                  <span className="font-mono text-slate/70">
                    {formatBytes(item.sizeBytes)}
                  </span>
                </div>
              ))
            )}
          </div>

          {assets.length > 0 ? (
            <div className="mt-3 space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-copper">
                Extracted Assets
              </div>
              {assets.map((asset) => {
                const icon =
                  asset.kind === "extracted_audio" ? (
                    <Music size={12} className="shrink-0 text-slate/50" />
                  ) : asset.kind === "subtitle_track" ? (
                    <Subtitles size={12} className="shrink-0 text-olive" />
                  ) : (
                    <Video size={12} className="shrink-0 text-slate/50" />
                  );
                return (
                  <div
                    key={asset.id}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-2 border border-ink/10 bg-paper p-2 text-xs"
                  >
                    {icon}
                    <span className="truncate">
                      {asset.kind} · {asset.storageKey.split("/").at(-1)}
                    </span>
                    <span className="font-mono text-slate/70">
                      {formatBytes(asset.sizeBytes)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          {evidence.length > 0 ? (
            <div className="mt-3 space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-copper">
                Generated Evidence
              </div>
              {evidence.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="border border-ink/10 bg-paper p-2 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium">{item.kind}</span>
                    <span className="font-mono text-slate/70">
                      {Math.round(item.confidence * 100)}%
                    </span>
                  </div>
                  <p className="line-clamp-2 text-slate/80">{item.text}</p>
                </div>
              ))}
            </div>
          ) : null}

          {scenes.length > 0 ? (
            <div className="mt-3 space-y-2">
              <div className="text-xs uppercase tracking-[0.14em] text-copper">
                Script Draft
              </div>
              {scenes.map((scene) => (
                <div
                  key={scene.id}
                  className="border border-ink/10 bg-paper p-2 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-medium">{scene.heading}</span>
                    <span className="font-mono text-slate/70">
                      {scene.beats.length} beats
                    </span>
                  </div>
                  <p className="mb-2 text-slate/70">{scene.summary}</p>
                  {scene.beats[0] ? (
                    <p className="border-l-2 border-olive pl-2 text-slate/80">
                      {scene.beats[0].kind}: {scene.beats[0].text}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          {jobs.map((job) => (
            <div key={job.id} className="border border-ink/10 bg-panel p-2">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium">{job.kind}</span>
                <span className="font-mono text-slate/70">{job.status}</span>
              </div>
              <div className="mb-2 h-1.5 bg-rail">
                <div
                  className="h-1.5 bg-olive"
                  style={{ width: `${job.progress}%` }}
                />
              </div>
              <div className="text-xs text-slate/70">{job.stage}</div>
            </div>
          ))}
        </div>

        {message ? <p className="text-xs text-copper">{message}</p> : null}
      </div>
    </section>
  );
}
