import { execFile } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import type { MediaAsset } from "@vts/domain";

const execFileAsync = promisify(execFile);

type ProbeStream = {
  codec_type?: string;
  width?: number;
  height?: number;
  duration?: string;
  index?: number;
  codec_name?: string;
  tags?: Record<string, string>;
};

type ProbeOutput = {
  format?: {
    duration?: string;
  };
  streams?: ProbeStream[];
};

type ShotCandidate = {
  index: number;
  timeStartMs: number;
  timeEndMs: number;
  startFrame?: number;
  endFrame?: number;
  detector: string;
  confidence: number;
};

type ShotDetectorOutput = {
  detector: string;
  shots: ShotCandidate[];
};

type ShotSample = {
  shot: ShotCandidate;
  timeMs: number;
  role: "start" | "middle" | "end";
};

export type EmbeddedSubtitleTrack = {
  streamIndex: number;
  codec: string;
  language?: string;
  title?: string;
  storageKey: string;
};

export type MediaExtractionResult = {
  durationMs: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  hasEmbeddedSubtitles: boolean;
  embeddedSubtitleTracks: EmbeddedSubtitleTrack[];
  shotCount: number;
  keyframeSampleCount: number;
  assets: MediaAsset[];
};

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

function toMs(seconds?: string) {
  const parsed = Number(seconds);

  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Math.round(parsed * 1000);
}

async function probeMedia(inputPath: string) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    inputPath
  ]);

  return JSON.parse(stdout) as ProbeOutput;
}

function fallbackShots(durationMs: number): ShotCandidate[] {
  return [
    {
      index: 1,
      timeStartMs: 0,
      timeEndMs: durationMs,
      detector: "single-shot-fallback",
      confidence: 0.2
    }
  ];
}

function clampTimeMs(timeMs: number, durationMs: number) {
  return Math.max(0, Math.min(timeMs, Math.max(0, durationMs - 1)));
}

function toTimestampSeconds(timeMs: number) {
  return (timeMs / 1000).toFixed(3);
}

async function detectShots(input: {
  sourcePath: string;
  durationMs: number;
}) {
  const detector = process.env.VTS_SHOT_DETECTOR ?? "adaptive";
  const threshold = process.env.VTS_SHOT_THRESHOLD ?? "3.0";
  const minSceneLen = process.env.VTS_MIN_SHOT_LEN ?? "0.6s";

  try {
    const { stdout } = await execFileAsync(
      "uv",
      [
        "run",
        "python",
        join(workspaceRoot(), "apps/web/scripts/shot_detector.py"),
        "--video",
        input.sourcePath,
        "--detector",
        detector,
        "--threshold",
        threshold,
        "--min-scene-len",
        minSceneLen,
        "--duration-ms",
        String(input.durationMs)
      ],
      {
        cwd: workspaceRoot(),
        timeout: Number(process.env.VTS_SHOT_DETECT_TIMEOUT_MS ?? 5 * 60 * 1000),
        maxBuffer: 20 * 1024 * 1024
      }
    );
    const result = JSON.parse(stdout) as ShotDetectorOutput;
    return result.shots.length ? result.shots : fallbackShots(input.durationMs);
  } catch {
    return fallbackShots(input.durationMs);
  }
}

function buildShotSamples(shots: ShotCandidate[], durationMs: number) {
  const maxSamples = Number(process.env.VTS_MAX_SHOT_KEYFRAMES ?? 120);
  const samples: ShotSample[] = [];

  for (const shot of shots) {
    const shotDurationMs = shot.timeEndMs - shot.timeStartMs;
    const middle = clampTimeMs(
      Math.round((shot.timeStartMs + shot.timeEndMs) / 2),
      durationMs
    );

    if (shotDurationMs > 5000) {
      samples.push({
        shot,
        timeMs: clampTimeMs(shot.timeStartMs + 500, durationMs),
        role: "start"
      });
      samples.push({ shot, timeMs: middle, role: "middle" });
      samples.push({
        shot,
        timeMs: clampTimeMs(shot.timeEndMs - 500, durationMs),
        role: "end"
      });
    } else {
      samples.push({ shot, timeMs: middle, role: "middle" });
    }
  }

  if (samples.length <= maxSamples) {
    return samples;
  }

  const middleSamples = samples.filter((sample) => sample.role === "middle");
  return middleSamples.slice(0, maxSamples);
}

export async function extractMedia(input: {
  projectId: string;
  sourceMediaId: string;
  sourceStorageKey: string;
}) {
  const sourcePath = toStoragePath(input.sourceStorageKey);
  const probe = await probeMedia(sourcePath);
  const videoStream = probe.streams?.find((stream) => stream.codec_type === "video");
  const audioStream = probe.streams?.find((stream) => stream.codec_type === "audio");
  const durationMs =
    toMs(probe.format?.duration) || toMs(videoStream?.duration) || toMs(audioStream?.duration);
  const assetPrefix = `assets/${input.projectId}/${input.sourceMediaId}`;
  const assetDir = toStoragePath(assetPrefix);
  await mkdir(assetDir, { recursive: true });

  const assets: MediaAsset[] = [];
  const createdAt = new Date().toISOString();

  if (audioStream) {
    const audioStorageKey = `${assetPrefix}/audio.wav`;
    const audioPath = toStoragePath(audioStorageKey);
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      sourcePath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      audioPath
    ]);
    const audioStat = await stat(audioPath);

    assets.push({
      id: `asset_${crypto.randomUUID()}`,
      sourceMediaId: input.sourceMediaId,
      projectId: input.projectId,
      kind: "extracted_audio",
      storageKey: audioStorageKey,
      mimeType: "audio/wav",
      sizeBytes: audioStat.size,
      timeStartMs: 0,
      timeEndMs: durationMs,
      metadata: {
        sampleRate: 16000,
        channels: 1
      },
      createdAt
    });
  }

  const subtitleStreams =
    probe.streams?.filter((stream) => stream.codec_type === "subtitle") ?? [];
  const embeddedSubtitleTracks: EmbeddedSubtitleTrack[] = [];

  for (const subStream of subtitleStreams) {
    const streamIndex = subStream.index ?? 0;
    const codec = subStream.codec_name ?? "srt";
    const ext = codec === "ass" || codec === "ssa" ? "ass" : "srt";
    const lang = subStream.tags?.language ?? "und";
    const title = subStream.tags?.title ?? "";
    const subStorageKey = `${assetPrefix}/subtitle-stream-${streamIndex}-${lang}.${ext}`;
    const subPath = toStoragePath(subStorageKey);

    try {
      await execFileAsync("ffmpeg", [
        "-y",
        "-i",
        sourcePath,
        "-map",
        `0:${streamIndex}`,
        subPath
      ]);
      const subStat = await stat(subPath);
      if (subStat.size > 0) {
        assets.push({
          id: `asset_${crypto.randomUUID()}`,
          sourceMediaId: input.sourceMediaId,
          projectId: input.projectId,
          kind: "subtitle_track",
          storageKey: subStorageKey,
          mimeType: ext === "ass" ? "text/x-ass" : "application/x-subrip",
          sizeBytes: subStat.size,
          timeStartMs: 0,
          timeEndMs: durationMs,
          metadata: {
            streamIndex,
            codec,
            language: lang,
            title
          },
          createdAt
        });
        embeddedSubtitleTracks.push({
          streamIndex,
          codec,
          language: lang,
          title,
          storageKey: subStorageKey
        });
      }
    } catch {
      // Skip subtitle streams that cannot be extracted
    }
  }

  const shots = await detectShots({ sourcePath, durationMs });
  const samples = buildShotSamples(shots, durationMs);

  for (const [index, sample] of samples.entries()) {
    const file = `keyframe-${String(index + 1).padStart(3, "0")}-shot-${String(
      sample.shot.index
    ).padStart(3, "0")}-${sample.role}.jpg`;
    const filePath = join(assetDir, file);
    await execFileAsync("ffmpeg", [
      "-y",
      "-ss",
      toTimestampSeconds(sample.timeMs),
      "-i",
      sourcePath,
      "-frames:v",
      "1",
      "-q:v",
      "2",
      filePath
    ]);
    const fileStat = await stat(filePath);
    const timeStartMs = sample.timeMs;

    assets.push({
      id: `asset_${crypto.randomUUID()}`,
      sourceMediaId: input.sourceMediaId,
      projectId: input.projectId,
      kind: "keyframe",
      storageKey: `${assetPrefix}/${basename(file)}`,
      mimeType: "image/jpeg",
      sizeBytes: fileStat.size,
      timeStartMs,
      timeEndMs: Math.min(timeStartMs + 1000, durationMs),
      metadata: {
        frameIndex: index + 1,
        shotIndex: sample.shot.index,
        sampleRole: sample.role,
        shotStartMs: sample.shot.timeStartMs,
        shotEndMs: sample.shot.timeEndMs,
        shotDetector: sample.shot.detector,
        shotConfidence: sample.shot.confidence,
        shotStartFrame: sample.shot.startFrame,
        shotEndFrame: sample.shot.endFrame
      },
      createdAt
    });
  }

  return {
    durationMs,
    width: videoStream?.width,
    height: videoStream?.height,
    hasAudio: Boolean(audioStream),
    hasEmbeddedSubtitles: embeddedSubtitleTracks.length > 0,
    embeddedSubtitleTracks,
    shotCount: shots.length,
    keyframeSampleCount: samples.length,
    assets
  } satisfies MediaExtractionResult;
}
