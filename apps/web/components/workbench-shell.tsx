"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clapperboard,
  Download,
  GitBranch,
  Play,
  RefreshCw,
  UserRoundCheck
} from "lucide-react";
import type {
  Character,
  Evidence,
  MediaAsset,
  ProcessingJob,
  Project,
  Scene,
  SourceMedia,
  StoryBible
} from "@vts/domain";
import { ProjectIntake } from "./project-intake";
import { ScriptDraft } from "./script-draft";
import { SubtitleMatchPanel } from "./subtitle-match-panel";

type WorkbenchShellProps = {
  initialProject: Project;
  initialJobs: ProcessingJob[];
  initialMedia: SourceMedia[];
  initialAssets: MediaAsset[];
  initialEvidence: Evidence[];
  initialGeneratedScenes: Scene[];
  fallbackScenes: Scene[];
  fallbackEvidence: Evidence[];
  characters: Character[];
  storyBible: StoryBible;
};

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");

  return `${minutes}:${seconds}`;
}

export function WorkbenchShell({
  initialProject,
  initialJobs,
  initialMedia,
  initialAssets,
  initialEvidence,
  initialGeneratedScenes,
  fallbackScenes,
  fallbackEvidence,
  characters,
  storyBible
}: WorkbenchShellProps) {
  const [project, setProject] = useState(initialProject);
  const [generatedScenes, setGeneratedScenes] = useState(initialGeneratedScenes);
  const [generatedEvidence, setGeneratedEvidence] = useState(initialEvidence);
  const [activeBeatId, setActiveBeatId] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [previewTimeMs, setPreviewTimeMs] = useState(
    fallbackScenes[0].beats[0].timeStartMs
  );
  const videoRef = useRef<HTMLVideoElement>(null);

  const scenes = generatedScenes.length > 0 ? generatedScenes : fallbackScenes;
  const evidencePool =
    generatedScenes.length > 0 ? generatedEvidence : fallbackEvidence;
  const activeScene = scenes[0];
  const activeBeat =
    scenes
      .flatMap((scene) => scene.beats)
      .find((beat) => beat.id === activeBeatId) ??
    activeScene?.beats[0] ??
    fallbackScenes[0].beats[0];

  const activeEvidence = useMemo(
    () =>
      evidencePool.filter((item) => activeBeat.evidenceIds.includes(item.id)),
    [activeBeat.evidenceIds, evidencePool]
  );

  const subtitleEvidence = useMemo(
    () => evidencePool.filter((item) => item.kind === "subtitle"),
    [evidencePool]
  );

  const beatCount = scenes.reduce((sum, scene) => sum + scene.beats.length, 0);
  const hasGeneratedDraft = generatedScenes.length > 0;
  const previewProgress =
    project.durationMs > 0
      ? Math.min(100, Math.max(0, (previewTimeMs / project.durationMs) * 100))
      : 0;

  function seekToBeat(beatId: string, timeStartMs: number) {
    setActiveBeatId(beatId);
    setPreviewTimeMs(timeStartMs);
  }

  useEffect(() => {
    if (!videoRef.current || !videoPreviewUrl) {
      return;
    }

    videoRef.current.currentTime = previewTimeMs / 1000;
  }, [previewTimeMs, videoPreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  return (
    <div className="flex h-full flex-col gap-4 p-4 text-ink md:p-6">
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col gap-4">
        <header className="shrink-0 grid gap-4 border-b border-ink/15 pb-4 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate/70">
              <Clapperboard size={16} />
              Video-to-Script AI Workbench
            </div>
            <h1 className="max-w-4xl text-3xl font-semibold tracking-normal text-ink md:text-5xl">
              {project.title}
            </h1>
          </div>
          <div className="flex flex-wrap items-end gap-2 lg:justify-end">
            <button className="inline-flex h-10 items-center gap-2 border border-ink/20 bg-paper px-3 text-sm font-medium shadow-hairline">
              <RefreshCw size={16} />
              Regenerate Story
            </button>
            <button className="inline-flex h-10 items-center gap-2 bg-ink px-3 text-sm font-medium text-paper">
              <Download size={16} />
              Export
            </button>
          </div>
        </header>

        <section className="grid min-h-0 flex-1 gap-4 overflow-hidden xl:grid-cols-[minmax(380px,0.9fr)_minmax(520px,1.25fr)_340px]">
          <aside className="flex min-h-0 flex-col gap-4 overflow-hidden">
            <ProjectIntake
              initialProject={initialProject}
              initialJobs={initialJobs}
              initialMedia={initialMedia}
              initialAssets={initialAssets}
              initialEvidence={initialEvidence}
              initialScenes={initialGeneratedScenes}
              onVideoPreviewReady={(url) => {
                setVideoPreviewUrl((currentUrl) => {
                  if (currentUrl) {
                    URL.revokeObjectURL(currentUrl);
                  }
                  return url;
                });
              }}
              onProjectChange={(nextProject) => {
                setProject(nextProject);
                setGeneratedScenes([]);
                setGeneratedEvidence([]);
                setActiveBeatId(null);
                setPreviewTimeMs(0);
                setVideoPreviewUrl((currentUrl) => {
                  if (currentUrl) {
                    URL.revokeObjectURL(currentUrl);
                  }
                  return null;
                });
              }}
              onPipelineComplete={(payload) => {
                setProject(payload.project);
                setGeneratedScenes(payload.scenes);
                setGeneratedEvidence(payload.evidence);
                setActiveBeatId(payload.scenes[0]?.beats[0]?.id ?? null);
                setPreviewTimeMs(payload.scenes[0]?.beats[0]?.timeStartMs ?? 0);
              }}
            />

            <section className="shrink-0 overflow-hidden border border-ink/15 bg-ink text-paper">
              <div className="relative aspect-video bg-[linear-gradient(135deg,#20201c,#2f3b40_46%,#6f7a46)]">
                {videoPreviewUrl ? (
                  <video
                    ref={videoRef}
                    src={videoPreviewUrl}
                    controls
                    preload="metadata"
                    className="h-full w-full bg-ink object-contain"
                    onTimeUpdate={(event) => {
                      setPreviewTimeMs(
                        Math.round(event.currentTarget.currentTime * 1000)
                      );
                    }}
                  />
                ) : null}

                {!videoPreviewUrl ? (
                  <div className="absolute inset-0 flex flex-col justify-between p-4">
                    <div className="flex items-center justify-between text-xs text-paper/70">
                      <span>{formatTime(previewTimeMs)}</span>
                      <span>{formatTime(project.durationMs)}</span>
                    </div>
                    <div className="grid place-items-center">
                      <button
                        aria-label="Play current beat"
                        className="grid size-16 place-items-center rounded-full bg-paper text-ink"
                      >
                        <Play size={28} fill="currentColor" />
                      </button>
                    </div>
                    <div>
                      <div className="mb-2 h-1 bg-paper/20">
                        <div
                          className="h-1 bg-signal"
                          style={{ width: `${previewProgress}%` }}
                        />
                      </div>
                      <p className="text-sm text-paper/80">{activeBeat.text}</p>
                    </div>
                  </div>
                ) : (
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-ink/70 px-3 py-2 text-xs text-paper/80">
                    <span>{formatTime(previewTimeMs)}</span>
                    <span>{formatTime(project.durationMs)}</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 border-t border-paper/15 text-xs">
                <div className="p-3">
                  <div className="text-paper/45">Scenes</div>
                  <div className="text-lg font-semibold">{scenes.length}</div>
                </div>
                <div className="border-x border-paper/15 p-3">
                  <div className="text-paper/45">Beats</div>
                  <div className="text-lg font-semibold">{beatCount}</div>
                </div>
                <div className="p-3">
                  <div className="text-paper/45">Language</div>
                  <div className="text-lg font-semibold">
                    {project.primaryLanguage}
                  </div>
                </div>
              </div>
            </section>

            <section className="flex min-h-0 flex-1 flex-col overflow-hidden border border-ink/15 bg-paper">
              <div className="flex items-center justify-between border-b border-ink/10 p-3">
                <h2 className="text-sm font-semibold">Characters</h2>
                <UserRoundCheck size={16} />
              </div>
              <div className="min-h-0 flex-1 divide-y divide-ink/10 overflow-auto">
                {characters.map((character) => (
                  <button
                    key={character.id}
                    className="grid w-full grid-cols-[1fr_auto] gap-3 p-3 text-left hover:bg-panel"
                  >
                    <div>
                      <div className="font-medium">{character.displayName}</div>
                      <div className="text-xs text-slate/70">
                        {character.storyFunction}
                      </div>
                    </div>
                    <div className="font-mono text-xs text-slate/60">
                      {character.appearances} refs
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="flex min-h-0 flex-col overflow-hidden border border-ink/15 bg-paper">
              <div className="flex items-center justify-between border-b border-ink/10 p-3">
                <h2 className="text-sm font-semibold">Story Bible</h2>
                <GitBranch size={16} />
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3">
                <div>
                  <div className="mb-1 text-xs uppercase tracking-[0.14em] text-copper">
                    Logline
                  </div>
                  <p className="text-sm leading-5">{storyBible.logline}</p>
                </div>
                <div>
                  <div className="mb-1 text-xs uppercase tracking-[0.14em] text-copper">
                    Main Storyline
                  </div>
                  <p className="text-sm leading-5">{storyBible.storylines[0]}</p>
                </div>
                <div>
                  <div className="mb-1 text-xs uppercase tracking-[0.14em] text-copper">
                    Timeline
                  </div>
                  <ol className="space-y-1.5">
                    {storyBible.timeline.map((event) => (
                      <li
                        key={event}
                        className="border-l-2 border-olive pl-2 text-sm leading-5"
                      >
                        {event}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
          </aside>

          <ScriptDraft
            scenes={scenes}
            activeBeatId={activeBeatId}
            hasGeneratedDraft={hasGeneratedDraft}
            subtitleEvidence={subtitleEvidence}
            onSeekToBeat={seekToBeat}
          />

          <aside className="grid min-h-0 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-4 overflow-hidden">
            <section className="flex min-h-0 flex-col overflow-hidden border border-ink/15 bg-paper">
              <div className="border-b border-ink/10 p-3">
                <h2 className="text-sm font-semibold">Evidence</h2>
                <p className="text-xs text-slate/70">
                  Active beat · {formatTime(activeBeat.timeStartMs)}
                </p>
              </div>
              <div className="min-h-0 flex-1 divide-y divide-ink/10 overflow-auto">
                {activeEvidence.length > 0 ? (
                  activeEvidence.map((item) => (
                    <div key={item.id} className="p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs uppercase tracking-[0.14em] text-copper">
                          {item.kind}
                        </span>
                        <span className="font-mono text-xs text-slate/60">
                          {formatTime(item.timeStartMs)}-{formatTime(item.timeEndMs)}
                        </span>
                      </div>
                      <p className="text-sm leading-6">{item.text}</p>
                    </div>
                  ))
                ) : (
                  <div className="p-3 text-sm text-slate/70">
                    No evidence linked to this beat yet.
                  </div>
                )}
              </div>
            </section>

            <SubtitleMatchPanel
              scenes={scenes}
              subtitleEvidence={subtitleEvidence}
              activeBeatId={activeBeatId}
              onSeekToBeat={seekToBeat}
            />
          </aside>
        </section>
      </div>
    </div>
  );
}
