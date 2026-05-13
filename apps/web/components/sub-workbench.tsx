"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Film,
  Loader2,
  RefreshCw,
  Subtitles,
  Upload,
  Video,
  X
} from "lucide-react";
import type { Evidence, MediaAsset, ProcessingJob, Project, Scene, SourceMedia } from "@vts/domain";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function statusIcon(status: ProcessingJob["status"]) {
  switch (status) {
    case "completed":
      return <Check size={14} className="text-olive" />;
    case "running":
      return <Loader2 size={14} className="animate-spin text-signal" />;
    case "failed":
      return <X size={14} className="text-copper" />;
    default:
      return <ChevronRight size={14} className="text-slate/40" />;
  }
}

/* ---------- Subtitle Draft (Accordion) ---------- */

type SubtitleGroup = {
  id: string;
  label: string;
  timeStartMs: number;
  timeEndMs: number;
  cues: Evidence[];
};

function buildSubtitleGroups(
  subtitleEvidence: Evidence[],
  scenes?: Scene[]
): SubtitleGroup[] {
  if (scenes && scenes.length > 0) {
    return scenes.map((scene) => ({
      id: scene.id,
      label: scene.heading || `Scene ${scene.screenOrder}`,
      timeStartMs: scene.timeStartMs,
      timeEndMs: scene.timeEndMs,
      cues: subtitleEvidence.filter(
        (cue) => cue.timeStartMs >= scene.timeStartMs && cue.timeStartMs < scene.timeEndMs
      )
    }));
  }

  // No scenes: group by 30-second buckets
  const sorted = [...subtitleEvidence].sort((a, b) => a.timeStartMs - b.timeStartMs);
  const groups: SubtitleGroup[] = [];
  const bucketMs = 30000;

  for (const cue of sorted) {
    const bucketStart = Math.floor(cue.timeStartMs / bucketMs) * bucketMs;
    const bucketEnd = bucketStart + bucketMs;
    let group = groups.find((g) => g.timeStartMs === bucketStart);
    if (!group) {
      group = {
        id: `bucket_${bucketStart}`,
        label: `${formatTime(bucketStart)} – ${formatTime(bucketEnd)}`,
        timeStartMs: bucketStart,
        timeEndMs: bucketEnd,
        cues: []
      };
      groups.push(group);
    }
    group.cues.push(cue);
  }

  return groups;
}

function SubtitleDraft({
  subtitleEvidence,
  scenes,
  activeCueId,
  onSeekToCue
}: {
  subtitleEvidence: Evidence[];
  scenes?: Scene[];
  activeCueId: string | null;
  onSeekToCue: (cue: Evidence) => void;
}) {
  const groups = buildSubtitleGroups(subtitleEvidence, scenes);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const firstWithCues = groups.find((g) => g.cues.length > 0);
    return firstWithCues ? new Set([firstWithCues.id]) : new Set();
  });

  function toggle(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section className="flex min-h-0 flex-col overflow-hidden border border-ink/15 bg-paper">
      <div className="flex items-center justify-between border-b border-ink/10 p-3">
        <div>
          <h3 className="text-sm font-semibold">Subtitle Draft</h3>
          <p className="text-xs text-slate/70">
            {subtitleEvidence.length} cue{subtitleEvidence.length !== 1 ? "s" : ""} · click timecode to seek
          </p>
        </div>
        <Subtitles size={16} className="text-slate/50" />
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {groups.length === 0 ? (
          <div className="p-4 text-sm text-slate/70">
            No subtitle evidence yet. Upload a video to extract or search subtitles.
          </div>
        ) : (
          groups.map((group) => {
            const isExpanded = expandedIds.has(group.id);
            const hasCues = group.cues.length > 0;

            return (
              <article key={group.id} className="border-b border-ink/10">
                <button
                  onClick={() => toggle(group.id)}
                  disabled={!hasCues}
                  className={`flex w-full items-center justify-between px-4 py-3 text-left ${
                    hasCues ? "bg-panel hover:bg-panel/80" : "bg-paper/50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {hasCues ? (
                      isExpanded ? (
                        <ChevronDown size={16} className="text-slate/60" />
                      ) : (
                        <ChevronRight size={16} className="text-slate/60" />
                      )
                    ) : (
                      <span className="w-4" />
                    )}
                    <div>
                      <h4 className="text-sm font-semibold">{group.label}</h4>
                      <p className="text-xs text-slate/70">
                        {formatTime(group.timeStartMs)}-{formatTime(group.timeEndMs)}
                      </p>
                    </div>
                  </div>
                  {hasCues && (
                    <span className="rounded bg-olive/15 px-1.5 py-0.5 text-xs text-olive">
                      {group.cues.length} cue{group.cues.length !== 1 ? "s" : ""}
                    </span>
                  )}
                </button>

                {isExpanded && hasCues && (
                  <div className="divide-y divide-ink/10">
                    {group.cues.map((cue) => {
                      const isActive = cue.id === activeCueId;

                      return (
                        <div
                          key={cue.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSeekToCue(cue)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onSeekToCue(cue);
                            }
                          }}
                          className={`grid grid-cols-[82px_1fr] gap-3 p-4 text-left transition ${
                            isActive ? "bg-signal/20" : "hover:bg-panel/70"
                          }`}
                        >
                          <button
                            type="button"
                            title="Jump preview to this timecode"
                            onClick={(event) => {
                              event.stopPropagation();
                              onSeekToCue(cue);
                            }}
                            className="w-fit self-start border-b border-copper/50 font-mono text-xs text-copper hover:border-copper hover:text-ink"
                          >
                            {formatTime(cue.timeStartMs)}
                          </button>
                          <span>
                            <span className="text-sm leading-6">{cue.text}</span>
                            <span className="mt-1 block text-xs text-slate/50">
                              {cue.provider} · {Math.round(cue.confidence * 100)}%
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

/* ---------- Main Workbench ---------- */

type SubWorkbenchProps = {
  project: Project;
};

export function SubWorkbench({ project }: SubWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [media, setMedia] = useState<SourceMedia | null>(null);
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [previewTimeMs, setPreviewTimeMs] = useState(0);
  const [activeCueId, setActiveCueId] = useState<string | null>(null);

  const subtitleEvidence = evidence.filter((e) => e.kind === "subtitle");
  const asrEvidence = evidence.filter((e) => e.kind === "asr");
  const hasSubtitles = subtitleEvidence.length > 0;
  const hasAsr = asrEvidence.length > 0;

  const transcriptJob = jobs.find((j) => j.kind === "transcript");
  const extractionJob = jobs.find((j) => j.kind === "media_extraction");

  useEffect(() => {
    setVideoUrl(null);
    setMedia(null);
    setJobs([]);
    setAssets([]);
    setEvidence([]);
    setScenes([]);
    setMessage(null);
    setPreviewTimeMs(0);
    setActiveCueId(null);
  }, [project.id]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    if (videoRef.current && videoUrl) {
      videoRef.current.currentTime = previewTimeMs / 1000;
    }
  }, [previewTimeMs, videoUrl]);

  async function uploadFile(file: File) {
    setIsUploading(true);
    setMessage(null);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);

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

      setMedia(payload.media);
      setJobs(payload.jobs);
      setAssets(payload.assets);
      setEvidence(payload.evidence);
      setScenes(payload.scenes);
      setMessage("Processing complete.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function searchOnlineSubtitles() {
    setMessage("Searching online subtitles...");
    try {
      const response = await fetch(`/api/projects/${project.id}/subtitles/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languages: [project.primaryLanguage] })
      });

      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        throw new Error(err.error ?? "Search failed");
      }

      const payload = (await response.json()) as {
        downloaded?: { provider: string; language: string; media: SourceMedia; asset: MediaAsset };
        message?: string;
      };

      if (payload.downloaded) {
        setMedia(payload.downloaded.media);
        setAssets((prev) => [payload.downloaded!.asset, ...prev]);
        setMessage(
          `Downloaded subtitle from ${payload.downloaded.provider} (${payload.downloaded.language})`
        );
      } else {
        setMessage(payload.message ?? "No subtitles found online");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Search failed");
    }
  }

  function seekToCue(cue: Evidence) {
    setActiveCueId(cue.id);
    setPreviewTimeMs(cue.timeStartMs);
    if (videoRef.current) {
      videoRef.current.currentTime = cue.timeStartMs / 1000;
      void videoRef.current.play();
    }
  }

  return (
    <main className="flex h-full flex-col">
      {/* Header */}
      <header className="shrink-0 flex items-center justify-between border-b border-ink/15 bg-paper px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold">{project.title}</h1>
          <p className="text-xs text-slate/70">
            {project.id} · {project.primaryLanguage} · {project.status}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="inline-flex h-9 items-center gap-2 border border-ink/15 px-3 text-sm hover:bg-panel"
            onClick={() => void searchOnlineSubtitles()}
            disabled={!media}
          >
            <RefreshCw size={14} />
            Search Online
          </button>
          <button
            className="inline-flex h-9 items-center gap-2 bg-ink px-3 text-sm text-paper disabled:opacity-50"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            Upload Video
          </button>
        </div>
        <input
          ref={fileInputRef}
          className="hidden"
          type="file"
          accept="video/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file);
          }}
        />
      </header>

      {/* Pipeline strip */}
      <div className="shrink-0 grid grid-cols-3 border-b border-ink/15 bg-panel text-xs">
        <div className="flex items-center gap-2 border-r border-ink/10 p-3">
          {extractionJob ? statusIcon(extractionJob.status) : <ChevronRight size={14} className="text-slate/40" />}
          <span className="truncate">{extractionJob?.stage ?? "Media: waiting"}</span>
          {extractionJob && (
            <span className="ml-auto font-mono text-slate/60">{extractionJob.progress}%</span>
          )}
        </div>
        <div className="flex items-center gap-2 border-r border-ink/10 p-3">
          {transcriptJob ? statusIcon(transcriptJob.status) : <ChevronRight size={14} className="text-slate/40" />}
          <span className="truncate">
            {hasSubtitles
              ? `Subtitle: ${subtitleEvidence.length} cue(s)`
              : transcriptJob?.stage ?? "Subtitle: waiting"}
          </span>
        </div>
        <div className="flex items-center gap-2 p-3">
          {hasSubtitles ? (
            <Check size={14} className="text-olive" />
          ) : hasAsr ? (
            <Check size={14} className="text-signal" />
          ) : (
            <ChevronRight size={14} className="text-slate/40" />
          )}
          <span className="truncate">
            {hasSubtitles ? "ASR: skipped" : hasAsr ? `ASR: ${asrEvidence.length} seg(s)` : "ASR: not needed"}
          </span>
        </div>
      </div>

      {/* Main: Video + Subtitle Draft */}
      <div className="min-h-0 flex-1 p-6">
        <div className="mx-auto flex h-full max-w-6xl gap-6">
          {/* Left: Video */}
          <div className="flex min-h-0 w-[55%] flex-col gap-4">
            <div className="overflow-hidden border border-ink/15 bg-ink">
              <div className="relative aspect-video">
                {videoUrl ? (
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    controls
                    preload="metadata"
                    className="h-full w-full object-contain"
                    onTimeUpdate={(e) => setPreviewTimeMs(Math.round(e.currentTarget.currentTime * 1000))}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-paper/50">
                    <Film size={48} />
                    <p className="text-sm">Upload a video to start</p>
                  </div>
                )}
              </div>
            </div>

            {assets.length > 0 && (
              <div className="shrink-0 border border-ink/15 bg-paper p-4">
                <h3 className="mb-3 text-sm font-semibold">Extracted Assets</h3>
                <div className="space-y-2">
                  {assets.map((asset) => (
                    <div key={asset.id} className="flex items-center gap-2 text-xs">
                      {asset.kind === "subtitle_track" ? (
                        <Subtitles size={12} className="text-olive" />
                      ) : (
                        <Video size={12} className="text-slate/50" />
                      )}
                      <span className="flex-1 truncate">{asset.kind}</span>
                      <span className="text-slate/60">{formatBytes(asset.sizeBytes)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {message && (
              <div className="shrink-0 border border-ink/15 bg-panel p-3 text-sm text-copper">
                {message}
              </div>
            )}
          </div>

          {/* Right: Subtitle Draft */}
          <div className="min-h-0 w-[45%]">
            <SubtitleDraft
              subtitleEvidence={subtitleEvidence}
              scenes={scenes.length > 0 ? scenes : undefined}
              activeCueId={activeCueId}
              onSeekToCue={seekToCue}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
