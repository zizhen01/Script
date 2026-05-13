"use client";

import { Check, Unlink } from "lucide-react";
import type { Evidence, Scene, Beat } from "@vts/domain";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

type SubtitleMatch = {
  evidence: Evidence;
  matchedBeat: Beat | null;
  matchedScene: Scene | null;
};

type SubtitleMatchPanelProps = {
  scenes: Scene[];
  subtitleEvidence: Evidence[];
  activeBeatId: string | null;
  onSeekToBeat?: (beatId: string, timeStartMs: number) => void;
};

export function SubtitleMatchPanel({
  scenes,
  subtitleEvidence,
  activeBeatId,
  onSeekToBeat
}: SubtitleMatchPanelProps) {
  // Build evidenceId -> {beat, scene} mapping
  const evidenceToBeatMap = new Map<string, { beat: Beat; scene: Scene }>();
  for (const scene of scenes) {
    for (const beat of scene.beats) {
      for (const eid of beat.evidenceIds) {
        evidenceToBeatMap.set(eid, { beat, scene });
      }
    }
  }

  // Sort subtitle evidence by time
  const sorted = [...subtitleEvidence].sort(
    (a, b) => a.timeStartMs - b.timeStartMs
  );

  const matches: SubtitleMatch[] = sorted.map((evidence) => {
    const mapping = evidenceToBeatMap.get(evidence.id);
    return {
      evidence,
      matchedBeat: mapping?.beat ?? null,
      matchedScene: mapping?.scene ?? null
    };
  });

  const matchedCount = matches.filter((m) => m.matchedBeat).length;
  const unmatchedCount = matches.length - matchedCount;

  return (
    <section className="flex min-h-0 flex-col overflow-hidden border border-ink/15 bg-paper">
      <div className="border-b border-ink/10 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Subtitle Match</h2>
          <div className="flex items-center gap-2 text-xs">
            {matchedCount > 0 && (
              <span className="rounded bg-olive/15 px-1.5 py-0.5 text-olive">
                {matchedCount} matched
              </span>
            )}
            {unmatchedCount > 0 && (
              <span className="rounded bg-copper/15 px-1.5 py-0.5 text-copper">
                {unmatchedCount} unmatched
              </span>
            )}
          </div>
        </div>
        <p className="text-xs text-slate/70">
          {matches.length} cue{matches.length !== 1 ? "s" : ""} · click to seek
        </p>
      </div>

      <div className="min-h-0 flex-1 divide-y divide-ink/10 overflow-auto">
        {matches.length === 0 ? (
          <div className="p-3 text-sm text-slate/70">
            No subtitle evidence available.
            <br />
            Upload a video with embedded subtitles or search online.
          </div>
        ) : (
          matches.map((match, index) => {
            const isActive = match.matchedBeat?.id === activeBeatId;
            const isMatched = !!match.matchedBeat;

            return (
              <div
                key={match.evidence.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (match.matchedBeat && onSeekToBeat) {
                    onSeekToBeat(
                      match.matchedBeat.id,
                      match.matchedBeat.timeStartMs
                    );
                  }
                }}
                onKeyDown={(event) => {
                  if (
                    (event.key === "Enter" || event.key === " ") &&
                    match.matchedBeat &&
                    onSeekToBeat
                  ) {
                    event.preventDefault();
                    onSeekToBeat(
                      match.matchedBeat.id,
                      match.matchedBeat.timeStartMs
                    );
                  }
                }}
                className={`p-3 text-left transition ${
                  isActive ? "bg-signal/20" : "hover:bg-panel/70"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-xs text-copper">
                    #{String(index + 1).padStart(3, "0")} ·{" "}
                    {formatTime(match.evidence.timeStartMs)}-
                    {formatTime(match.evidence.timeEndMs)}
                  </span>
                  {isMatched ? (
                    <span className="inline-flex items-center gap-1 rounded bg-olive/15 px-1.5 py-0.5 text-xs text-olive">
                      <Check size={10} />
                      {match.matchedScene?.heading ?? "Scene"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-rail px-1.5 py-0.5 text-xs text-slate/60">
                      <Unlink size={10} />
                      unmatched
                    </span>
                  )}
                </div>

                <p className="mb-1.5 text-sm leading-5">{match.evidence.text}</p>

                {isMatched && match.matchedBeat && (
                  <div className="border-l-2 border-olive pl-2 text-xs text-slate/70">
                    <span className="uppercase tracking-[0.1em] text-olive">
                      {match.matchedBeat.kind}
                    </span>
                    {" · "}
                    {formatTime(match.matchedBeat.timeStartMs)} ·{" "}
                    {match.matchedBeat.text.slice(0, 60)}
                    {match.matchedBeat.text.length > 60 ? "…" : ""}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
