"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Check,
  AlertTriangle,
  SplitSquareHorizontal,
  FileText
} from "lucide-react";
import type { Scene, Beat, Evidence } from "@vts/domain";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

type ScriptDraftProps = {
  scenes: Scene[];
  activeBeatId: string | null;
  hasGeneratedDraft: boolean;
  subtitleEvidence: Evidence[];
  onSeekToBeat: (beatId: string, timeStartMs: number) => void;
};

export function ScriptDraft({
  scenes,
  activeBeatId,
  hasGeneratedDraft,
  subtitleEvidence,
  onSeekToBeat
}: ScriptDraftProps) {
  const [expandedSceneIds, setExpandedSceneIds] = useState<Set<string>>(() => {
    const first = scenes[0]?.id;
    return first ? new Set([first]) : new Set();
  });

  function toggleScene(sceneId: string) {
    setExpandedSceneIds((prev) => {
      const next = new Set(prev);
      if (next.has(sceneId)) {
        next.delete(sceneId);
      } else {
        next.add(sceneId);
      }
      return next;
    });
  }

  // Build a map: evidenceId → beat that references it
  const evidenceToBeatMap = new Map<string, Beat>();
  for (const scene of scenes) {
    for (const beat of scene.beats) {
      for (const eid of beat.evidenceIds) {
        evidenceToBeatMap.set(eid, beat);
      }
    }
  }

  // Build a map: beatId → count of subtitle evidence linked
  const beatSubtitleCount = new Map<string, number>();
  for (const scene of scenes) {
    for (const beat of scene.beats) {
      let count = 0;
      for (const eid of beat.evidenceIds) {
        if (subtitleEvidence.some((se) => se.id === eid)) {
          count++;
        }
      }
      beatSubtitleCount.set(beat.id, count);
    }
  }

  return (
    <section className="flex min-h-0 flex-col overflow-hidden border border-ink/15 bg-paper">
      <div className="flex items-center justify-between border-b border-ink/10 p-3">
        <div>
          <h2 className="text-sm font-semibold">Script Draft</h2>
          <p className="text-xs text-slate/70">
            {hasGeneratedDraft
              ? "Generated from uploaded media evidence"
              : "Seed example · upload a clip to replace it"}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            aria-label="Split scene"
            className="grid size-9 place-items-center border border-ink/15 hover:bg-panel"
          >
            <SplitSquareHorizontal size={16} />
          </button>
          <button
            aria-label="Open exports"
            className="grid size-9 place-items-center border border-ink/15 hover:bg-panel"
          >
            <FileText size={16} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {scenes.map((scene) => {
          const isExpanded = expandedSceneIds.has(scene.id);
          const matchedBeats = scene.beats.filter(
            (b) => (beatSubtitleCount.get(b.id) ?? 0) > 0
          );

          return (
            <article key={scene.id} className="border-b border-ink/10">
              <button
                onClick={() => toggleScene(scene.id)}
                className="flex w-full items-center justify-between bg-panel px-4 py-3 text-left hover:bg-panel/80"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? (
                    <ChevronDown size={16} className="text-slate/60" />
                  ) : (
                    <ChevronRight size={16} className="text-slate/60" />
                  )}
                  <div>
                    <h3 className="text-sm font-semibold uppercase">
                      {scene.heading}
                    </h3>
                    <p className="text-xs text-slate/70">
                      {formatTime(scene.timeStartMs)}-{formatTime(scene.timeEndMs)} ·{" "}
                      {scene.storyTimeLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate/60">
                  <span>
                    {scene.beats.length} beat{scene.beats.length !== 1 ? "s" : ""}
                  </span>
                  {matchedBeats.length > 0 && (
                    <span className="rounded bg-olive/15 px-1.5 py-0.5 text-olive">
                      {matchedBeats.length} matched
                    </span>
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="divide-y divide-ink/10">
                  {scene.beats.map((beat) => {
                    const isActive = beat.id === activeBeatId;
                    const subCount = beatSubtitleCount.get(beat.id) ?? 0;

                    return (
                      <div
                        key={beat.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSeekToBeat(beat.id, beat.timeStartMs)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onSeekToBeat(beat.id, beat.timeStartMs);
                          }
                        }}
                        className={`grid w-full grid-cols-[82px_1fr_auto] gap-3 p-4 text-left transition ${
                          isActive ? "bg-signal/20" : "hover:bg-panel/70"
                        }`}
                      >
                        <button
                          type="button"
                          title="Jump preview to this timecode"
                          onClick={(event) => {
                            event.stopPropagation();
                            onSeekToBeat(beat.id, beat.timeStartMs);
                          }}
                          className="w-fit self-start border-b border-copper/50 font-mono text-xs text-copper hover:border-copper hover:text-ink"
                        >
                          {formatTime(beat.timeStartMs)}
                        </button>
                        <span>
                          <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-copper">
                            {beat.kind}
                            {beat.speaker ? ` · ${beat.speaker}` : ""}
                          </span>
                          <span className="text-sm leading-6">{beat.text}</span>
                          {subCount > 0 && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-olive/15 px-1.5 py-0.5 text-xs text-olive">
                              <Check size={10} />
                              {subCount} subtitle cue{subCount > 1 ? "s" : ""}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-2 text-xs">
                          {beat.conflictStatus === "conflict" ? (
                            <AlertTriangle size={15} className="text-copper" />
                          ) : (
                            <Check size={15} className="text-olive" />
                          )}
                          {Math.round(beat.confidence * 100)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
