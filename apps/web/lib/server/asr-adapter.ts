import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Evidence, MediaAsset } from "@vts/domain";

const execFileAsync = promisify(execFile);

const DEFAULT_QWEN_ASR_MODEL_PATH =
  "/Users/lucas/Downloads/Projects/bedtimenews-rag/models/qwen-qwen3-asr-1.7b-8bit";
const DEFAULT_QWEN_ASR_PROJECT_PATH =
  "/Users/lucas/Downloads/Projects/bedtimenews-rag";

export type TranscriptSegment = {
  timeStartMs: number;
  timeEndMs: number;
  text: string;
  speakerLabel?: string;
  confidence: number;
};

export type AsrResult = {
  segments: TranscriptSegment[];
  evidence: Evidence[];
  provider: string;
};

function buildMockSegments(durationMs: number): TranscriptSegment[] {
  return [
    {
      timeStartMs: 0,
      timeEndMs: Math.max(1000, Math.min(durationMs, 30000)),
      text:
        "Mock ASR placeholder: configure local Qwen ASR or OPENAI_API_KEY to generate real transcript segments from this audio.",
      speakerLabel: "speaker_1",
      confidence: 0.2
    }
  ];
}

function localStorageRoot() {
  return join(workspaceRoot(), "local-storage");
}

function workspaceRoot() {
  return process.cwd().endsWith(join("apps", "web"))
    ? join(process.cwd(), "../..")
    : process.cwd();
}

function toStoragePath(storageKey: string) {
  return join(localStorageRoot(), storageKey);
}

function toOpenAiLanguage(primaryLanguage?: string) {
  const map: Record<string, string> = {
    "zh-CN": "zh",
    "zh-TW": "zh",
    en: "en",
    ja: "ja",
    ko: "ko"
  };

  return primaryLanguage ? map[primaryLanguage] : undefined;
}

type OpenAiVerboseJson = {
  segments?: Array<{
    start?: number;
    end?: number;
    text?: string;
  }>;
  text?: string;
};

type QwenAsrJson = {
  text?: string;
  language?: string;
  chunks?: Array<{
    start?: number;
    end?: number;
    text?: string;
  }>;
  segments?: Array<{
    start?: number;
    end?: number;
    text?: string;
  }>;
};

function toQwenLanguage(primaryLanguage?: string) {
  const map: Record<string, string> = {
    "zh-CN": "Chinese",
    "zh-TW": "Chinese",
    en: "English",
    ja: "Japanese",
    ko: "Korean"
  };

  return primaryLanguage ? (map[primaryLanguage] ?? primaryLanguage) : "Chinese";
}

function shouldPreferLocalQwen(primaryLanguage?: string) {
  if (process.env.VTS_ASR_PROVIDER === "openai") {
    return false;
  }

  if (process.env.VTS_ASR_PROVIDER === "qwen-local") {
    return true;
  }

  return !primaryLanguage || primaryLanguage.startsWith("zh");
}

function fromTimedTextItems(
  items:
    | Array<{
        start?: number;
        end?: number;
        text?: string;
      }>
    | undefined,
  confidence: number
): TranscriptSegment[] {
  return (items ?? [])
    .filter((item) => item.text?.trim())
    .map((item) => ({
      timeStartMs: Math.round((item.start ?? 0) * 1000),
      timeEndMs: Math.round((item.end ?? item.start ?? 0) * 1000),
      text: item.text?.trim() ?? "",
      speakerLabel: "speaker_1",
      confidence
    }));
}

async function transcribeWithLocalQwen(input: {
  audioAsset: MediaAsset;
  primaryLanguage?: string;
}) {
  if (!shouldPreferLocalQwen(input.primaryLanguage)) {
    return null;
  }

  const modelPath = process.env.VTS_QWEN_ASR_MODEL_PATH ?? DEFAULT_QWEN_ASR_MODEL_PATH;
  const projectPath =
    process.env.VTS_QWEN_ASR_PROJECT_PATH ?? DEFAULT_QWEN_ASR_PROJECT_PATH;
  const audioPath = toStoragePath(input.audioAsset.storageKey);
  const wrapperPath = join(workspaceRoot(), "apps/web/scripts/qwen_asr_wrapper.py");
  const timeout = Number(process.env.VTS_QWEN_ASR_TIMEOUT_MS ?? 20 * 60 * 1000);

  const { stdout } = await execFileAsync(
    "uv",
    [
      "run",
      "--project",
      projectPath,
      "python",
      wrapperPath,
      "--audio",
      audioPath,
      "--model",
      modelPath,
      "--language",
      toQwenLanguage(input.primaryLanguage),
      "--context",
      process.env.VTS_QWEN_ASR_CONTEXT ?? "",
      "--timestamps"
    ],
    {
      cwd: projectPath,
      timeout,
      maxBuffer: 50 * 1024 * 1024
    }
  );

  const result = JSON.parse(stdout) as QwenAsrJson;
  const segments = fromTimedTextItems(
    result.chunks?.length ? result.chunks : result.segments,
    0.84
  );

  if (segments.length) {
    return segments;
  }

  if (result.text?.trim()) {
    return [
      {
        timeStartMs: 0,
        timeEndMs: input.audioAsset.timeEndMs,
        text: result.text.trim(),
        speakerLabel: "speaker_1",
        confidence: 0.8
      }
    ];
  }

  return [];
}

async function transcribeWithOpenAi(input: {
  audioAsset: MediaAsset;
  primaryLanguage?: string;
}) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const audioPath = toStoragePath(input.audioAsset.storageKey);
  const audioBytes = await readFile(audioPath);
  const formData = new FormData();
  formData.set("model", "whisper-1");
  formData.set("response_format", "verbose_json");

  const language = toOpenAiLanguage(input.primaryLanguage);
  if (language) {
    formData.set("language", language);
  }

  formData.set(
    "file",
    new File([audioBytes], "audio.wav", {
      type: "audio/wav"
    })
  );

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`
    },
    body: formData
  });

  if (!response.ok) {
    throw new Error(`OpenAI ASR failed: ${response.status} ${await response.text()}`);
  }

  const result = (await response.json()) as OpenAiVerboseJson;

  if (result.segments?.length) {
    return result.segments
      .filter((segment) => segment.text?.trim())
      .map((segment) => ({
        timeStartMs: Math.round((segment.start ?? 0) * 1000),
        timeEndMs: Math.round((segment.end ?? segment.start ?? 0) * 1000),
        text: segment.text?.trim() ?? "",
        speakerLabel: "speaker_1",
        confidence: 0.86
      }));
  }

  if (result.text?.trim()) {
    return [
      {
        timeStartMs: 0,
        timeEndMs: input.audioAsset.timeEndMs,
        text: result.text.trim(),
        speakerLabel: "speaker_1",
        confidence: 0.8
      }
    ];
  }

  return [];
}

export async function transcribeAudio(input: {
  projectId: string;
  audioAsset: MediaAsset;
  primaryLanguage?: string;
}) {
  const qwenSegments = await transcribeWithLocalQwen({
    audioAsset: input.audioAsset,
    primaryLanguage: input.primaryLanguage
  });
  const openAiSegments = qwenSegments
    ? null
    : await transcribeWithOpenAi({
        audioAsset: input.audioAsset,
        primaryLanguage: input.primaryLanguage
      });
  const provider = qwenSegments
    ? "local-qwen3-asr-1.7b-8bit"
    : openAiSegments
      ? "openai-whisper-1"
      : "mock-asr-adapter";
  const segments =
    qwenSegments ?? openAiSegments ?? buildMockSegments(input.audioAsset.timeEndMs);
  const evidence = segments.map((segment) => ({
    id: `evidence_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "asr" as const,
    text: segment.speakerLabel
      ? `${segment.speakerLabel}: ${segment.text}`
      : segment.text,
    confidence: segment.confidence,
    provider,
    timeStartMs: segment.timeStartMs,
    timeEndMs: segment.timeEndMs
  }));

  return { segments, evidence, provider } satisfies AsrResult;
}
