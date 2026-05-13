import type { Beat, Evidence, Scene } from "@vts/domain";

export type ScriptSynthesisResult = {
  scenes: Scene[];
  beatCount: number;
};

function evidenceToBeat(input: {
  evidence: Evidence;
  sceneId: string;
  order: number;
}): Beat {
  const { evidence, sceneId, order } = input;
  const isDialogue = evidence.kind === "asr" || evidence.kind === "subtitle";
  const isTextOnScreen = evidence.kind === "ocr";
  const speakerMatch = isDialogue ? evidence.text.match(/^(speaker_\d+):\s*(.+)$/) : null;

  return {
    id: `beat_${crypto.randomUUID()}`,
    sceneId,
    order,
    timeStartMs: evidence.timeStartMs,
    timeEndMs: evidence.timeEndMs,
    kind: isDialogue ? "dialogue" : isTextOnScreen ? "text_on_screen" : "action",
    text: speakerMatch?.[2] ?? evidence.text,
    speaker: speakerMatch?.[1],
    confidence: evidence.confidence,
    reviewStatus: evidence.confidence < 0.75 ? "needs_review" : "generated",
    conflictStatus: "none",
    evidenceIds: [evidence.id]
  };
}

export async function synthesizeScript(input: {
  projectId: string;
  durationMs: number;
  evidence: Evidence[];
}) {
  const sourceEvidence = input.evidence
    .filter((item) => item.kind === "asr" || item.kind === "subtitle" || item.kind === "visual" || item.kind === "ocr")
    .sort((a, b) => a.timeStartMs - b.timeStartMs || a.kind.localeCompare(b.kind));

  const sceneId = `scene_${crypto.randomUUID()}`;
  const beats = sourceEvidence.map((evidence, index) =>
    evidenceToBeat({
      evidence,
      sceneId,
      order: index + 1
    })
  );

  const scene: Scene = {
    id: sceneId,
    projectId: input.projectId,
    screenOrder: 1,
    storyOrder: 1,
    timeStartMs: beats[0]?.timeStartMs ?? 0,
    timeEndMs: Math.max(...beats.map((beat) => beat.timeEndMs), input.durationMs),
    heading: "INT./EXT. GENERATED SCENE - UNKNOWN",
    summary:
      beats.length > 0
        ? "Generated from ASR, visual, and OCR evidence. Review scene boundary and heading."
        : "No usable evidence was available for script synthesis.",
    temporalRelation: "unknown",
    storyTimeLabel: "Generated order",
    reviewStatus: "needs_review",
    beats
  };

  return {
    scenes: [scene],
    beatCount: beats.length
  } satisfies ScriptSynthesisResult;
}
