import type { Evidence, MediaAsset } from "@vts/domain";

export type VisionAnalysisResult = {
  evidence: Evidence[];
};

type KeyframeSummary = {
  visualText: string;
  ocrText?: string;
  confidence: number;
};

function describeKeyframe(asset: MediaAsset, index: number): KeyframeSummary {
  const summaries: KeyframeSummary[] = [
    {
      visualText:
        "A generated test frame with strong color bars and geometric motion; useful for validating frame extraction but not story content.",
      ocrText: "TESTSRC",
      confidence: 0.72
    },
    {
      visualText:
        "A representative frame is available for location, action, visible character, prop, and mood analysis.",
      confidence: 0.68
    }
  ];

  return summaries[index % summaries.length] ?? summaries[0];
}

export async function analyzeKeyframes(input: {
  projectId: string;
  keyframes: MediaAsset[];
}) {
  const evidence: Evidence[] = [];

  for (const [index, keyframe] of input.keyframes.entries()) {
    const summary = describeKeyframe(keyframe, index);

    evidence.push({
      id: `evidence_${crypto.randomUUID()}`,
      projectId: input.projectId,
      kind: "visual",
      text: summary.visualText,
      confidence: summary.confidence,
      provider: "mock-vision-adapter",
      timeStartMs: keyframe.timeStartMs,
      timeEndMs: keyframe.timeEndMs
    });

    if (summary.ocrText) {
      evidence.push({
        id: `evidence_${crypto.randomUUID()}`,
        projectId: input.projectId,
        kind: "ocr",
        text: summary.ocrText,
        confidence: Math.min(summary.confidence + 0.1, 0.98),
        provider: "mock-ocr-adapter",
        timeStartMs: keyframe.timeStartMs,
        timeEndMs: keyframe.timeEndMs
      });
    }
  }

  return { evidence } satisfies VisionAnalysisResult;
}
