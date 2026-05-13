import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

function workspaceRoot() {
  return process.cwd().endsWith(join("apps", "web"))
    ? join(process.cwd(), "../..")
    : process.cwd();
}

function localStorageRoot() {
  return join(workspaceRoot(), "local-storage");
}
import type {
  Evidence,
  MediaAsset,
  ProcessingJob,
  Project,
  Scene,
  SourceMedia
} from "@vts/domain";
import { mockEvidence, mockProject } from "../mock-project";
import { transcribeAudio } from "./asr-adapter";
import { extractMedia } from "./media-extractor";
import { analyzeKeyframes } from "./vision-adapter";
import { synthesizeScript } from "./script-synthesis-adapter";
import { getSubtitleSearchAdapter, parseSubtitleAsset } from "./subtitle-adapter";

type StoreState = {
  projects: Project[];
  media: SourceMedia[];
  assets: MediaAsset[];
  evidence: Evidence[];
  scenes: Scene[];
  jobs: ProcessingJob[];
};

declare global {
  var __vtsMockStore: StoreState | undefined;
}

function now() {
  return new Date().toISOString();
}

function getStore() {
  if (!globalThis.__vtsMockStore) {
    globalThis.__vtsMockStore = {
      projects: [mockProject],
      media: [],
      assets: [],
      evidence: [...mockEvidence],
      scenes: [],
      jobs: [
        {
          id: "job_seed_script",
          projectId: mockProject.id,
          kind: "script_synthesis",
          status: "completed",
          progress: 100,
          stage: "Mock script draft ready",
          output: {
            scenes: 3,
            beats: 7
          },
          createdAt: now(),
          updatedAt: now()
        }
      ]
    };
  }

  globalThis.__vtsMockStore.assets ??= [];
  globalThis.__vtsMockStore.evidence ??= [...mockEvidence];
  globalThis.__vtsMockStore.scenes ??= [];

  return globalThis.__vtsMockStore;
}

export function listProjects() {
  return getStore().projects;
}

export function getProject(projectId: string) {
  return getStore().projects.find((project) => project.id === projectId);
}

export function listJobs(projectId: string) {
  return getStore().jobs.filter((job) => job.projectId === projectId);
}

export function listMedia(projectId: string) {
  return getStore().media.filter((media) => media.projectId === projectId);
}

export function listMediaAssets(projectId: string) {
  return getStore().assets.filter((asset) => asset.projectId === projectId);
}

export function listEvidence(projectId: string) {
  return getStore().evidence.filter((evidence) => evidence.projectId === projectId);
}

export function listScenes(projectId: string) {
  return getStore().scenes.filter((scene) => scene.projectId === projectId);
}

export function createProject(input: {
  title: string;
  primaryLanguage: string;
}) {
  const project: Project = {
    id: `project_${crypto.randomUUID()}`,
    title: input.title,
    primaryLanguage: input.primaryLanguage,
    status: "draft",
    durationMs: 0
  };

  getStore().projects.unshift(project);
  return project;
}

export async function saveUploadedSubtitle(input: {
  projectId: string;
  file: File;
  language?: string;
}) {
  const project = getProject(input.projectId);
  if (!project) {
    throw new Error("Project not found");
  }

  const bytes = Buffer.from(await input.file.arrayBuffer());
  const uploadDir = join(localStorageRoot(), "uploads", input.projectId);
  await mkdir(uploadDir, { recursive: true });

  const mediaId = `media_${crypto.randomUUID()}`;
  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `uploads/${input.projectId}/${mediaId}-${safeName}`;
  const storagePath = join(localStorageRoot(), storageKey);
  await writeFile(storagePath, bytes);

  const createdAt = now();
  const ext = safeName.split(".").pop()?.toLowerCase() ?? "";
  const mimeType =
    ext === "ass" || ext === "ssa"
      ? "text/x-ass"
      : ext === "vtt"
        ? "text/vtt"
        : "application/x-subrip";

  const media: SourceMedia = {
    id: mediaId,
    projectId: input.projectId,
    kind: "subtitle",
    originalFilename: input.file.name,
    storageKey,
    mimeType,
    sizeBytes: input.file.size,
    createdAt
  };

  const asset: MediaAsset = {
    id: `asset_${crypto.randomUUID()}`,
    sourceMediaId: media.id,
    projectId: input.projectId,
    kind: "subtitle_track",
    storageKey,
    mimeType,
    sizeBytes: input.file.size,
    timeStartMs: 0,
    timeEndMs: project.durationMs,
    metadata: {
      uploaded: true,
      language: input.language ?? project.primaryLanguage,
      extension: ext
    },
    createdAt
  };

  const store = getStore();
  store.media.unshift(media);
  store.assets.unshift(asset);

  return { media, asset };
}

export async function saveUploadedMedia(input: {
  projectId: string;
  file: File;
}) {
  const project = getProject(input.projectId);

  if (!project) {
    throw new Error("Project not found");
  }

  const bytes = Buffer.from(await input.file.arrayBuffer());
  const uploadDir = join(localStorageRoot(), "uploads", input.projectId);
  await mkdir(uploadDir, { recursive: true });

  const mediaId = `media_${crypto.randomUUID()}`;
  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `uploads/${input.projectId}/${mediaId}-${safeName}`;
  const storagePath = join(localStorageRoot(), storageKey);
  await writeFile(storagePath, bytes);

  const createdAt = now();
  const media: SourceMedia = {
    id: mediaId,
    projectId: input.projectId,
    kind: "video",
    originalFilename: input.file.name,
    storageKey,
    mimeType: input.file.type || "application/octet-stream",
    sizeBytes: input.file.size,
    createdAt
  };

  const ingestJob: ProcessingJob = {
    id: `job_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "ingest",
    status: "completed",
    progress: 100,
    stage: "Uploaded and queued for media extraction",
    input: {
      sourceMediaId: media.id,
      originalFilename: media.originalFilename
    },
    output: {
      nextStage: "media_extraction",
      mocked: false
    },
    createdAt,
    updatedAt: createdAt
  };

  const extractionJob: ProcessingJob = {
    id: `job_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "media_extraction",
    status: "running",
    progress: 35,
    stage: "Probing media with ffprobe",
    input: {
      sourceMediaId: media.id,
      storageKey: media.storageKey
    },
    createdAt,
    updatedAt: createdAt
  };

  const visualJob: ProcessingJob = {
    id: `job_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "visual_analysis",
    status: "queued",
    progress: 0,
    stage: "Waiting for keyframes",
    input: {
      sourceMediaId: media.id
    },
    createdAt,
    updatedAt: createdAt
  };

  const transcriptJob: ProcessingJob = {
    id: `job_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "transcript",
    status: "queued",
    progress: 0,
    stage: "Waiting for extracted audio",
    input: {
      sourceMediaId: media.id
    },
    createdAt,
    updatedAt: createdAt
  };

  const scriptJob: ProcessingJob = {
    id: `job_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "script_synthesis",
    status: "queued",
    progress: 0,
    stage: "Waiting for ASR and visual evidence",
    input: {
      sourceMediaId: media.id
    },
    createdAt,
    updatedAt: createdAt
  };

  const store = getStore();
  store.media.unshift(media);
  store.jobs.unshift(scriptJob);
  store.jobs.unshift(transcriptJob);
  store.jobs.unshift(visualJob);
  store.jobs.unshift(extractionJob);
  store.jobs.unshift(ingestJob);

  project.status = "processing";

  try {
    const extraction = await extractMedia({
      projectId: input.projectId,
      sourceMediaId: media.id,
      sourceStorageKey: media.storageKey
    });

    media.durationMs = extraction.durationMs;
    project.durationMs = extraction.durationMs;
    project.status = "queued";
    store.assets.unshift(...extraction.assets);

    extractionJob.status = "completed";
    extractionJob.progress = 100;
    extractionJob.stage = "Audio and keyframes extracted";
    extractionJob.output = {
      durationMs: extraction.durationMs,
      width: extraction.width,
      height: extraction.height,
      hasAudio: extraction.hasAudio,
      hasEmbeddedSubtitles: extraction.hasEmbeddedSubtitles,
      embeddedSubtitleTrackCount: extraction.embeddedSubtitleTracks.length,
      shotCount: extraction.shotCount,
      keyframeSampleCount: extraction.keyframeSampleCount,
      assetCount: extraction.assets.length
    };
    extractionJob.updatedAt = now();

    // Step 1: Try embedded subtitles first (way 3)
    const subtitleAssets = extraction.assets.filter(
      (asset) => asset.kind === "subtitle_track"
    );
    let subtitleEvidenceGenerated = false;
    let totalCueCount = 0;

    if (subtitleAssets.length > 0) {
      transcriptJob.status = "running";
      transcriptJob.progress = 40;
      transcriptJob.stage = "Parsing embedded subtitle tracks";
      transcriptJob.updatedAt = now();

      for (const subAsset of subtitleAssets) {
        const parsed = await parseSubtitleAsset({
          projectId: input.projectId,
          asset: subAsset,
          source: "embedded"
        });
        store.evidence.unshift(...parsed.evidence);
        totalCueCount += parsed.cues.length;
      }

      subtitleEvidenceGenerated = true;
      transcriptJob.status = "completed";
      transcriptJob.progress = 100;
      transcriptJob.stage = `Embedded subtitles parsed: ${subtitleAssets.length} track(s), ${totalCueCount} cues · ASR skipped`;
      transcriptJob.output = {
        source: "embedded",
        trackCount: subtitleAssets.length,
        cueCount: totalCueCount,
        skippedAsr: true
      };
      transcriptJob.updatedAt = now();
    }

    // Step 2: No embedded subtitles → search online (way 2)
    if (!subtitleEvidenceGenerated) {
      transcriptJob.status = "running";
      transcriptJob.progress = 30;
      transcriptJob.stage = "No embedded subtitles. Searching online...";
      transcriptJob.updatedAt = now();

      try {
        const adapter = await getSubtitleSearchAdapter();
        const videoPath = join(
          process.cwd().endsWith(join("apps", "web"))
            ? join(process.cwd(), "../..")
            : process.cwd(),
          "local-storage",
          media.storageKey
        );

        const results = await adapter.search({
          filename: media.originalFilename,
          filePath: videoPath,
          fileSize: media.sizeBytes,
          languages: [project.primaryLanguage]
        });

        if (results.length > 0) {
          const best = results[0];
          const subtitleText = await adapter.download(best);

          // Save downloaded subtitle as a file
          const subMediaId = `media_${crypto.randomUUID()}`;
          const safeName = `online-subtitle-${best.provider}-${best.language}.srt`;
          const subStorageKey = `uploads/${input.projectId}/${subMediaId}-${safeName}`;
          const subStoragePath = join(localStorageRoot(), subStorageKey);
          await mkdir(join(subStoragePath, ".."), { recursive: true });
          await writeFile(subStoragePath, subtitleText);

          const subMedia: SourceMedia = {
            id: subMediaId,
            projectId: input.projectId,
            kind: "subtitle",
            originalFilename: safeName,
            storageKey: subStorageKey,
            mimeType: "application/x-subrip",
            sizeBytes: Buffer.byteLength(subtitleText, "utf-8"),
            createdAt: now()
          };

          const subAsset: MediaAsset = {
            id: `asset_${crypto.randomUUID()}`,
            sourceMediaId: subMedia.id,
            projectId: input.projectId,
            kind: "subtitle_track",
            storageKey: subStorageKey,
            mimeType: "application/x-subrip",
            sizeBytes: Buffer.byteLength(subtitleText, "utf-8"),
            timeStartMs: 0,
            timeEndMs: extraction.durationMs,
            metadata: {
              downloaded: true,
              provider: best.provider,
              language: best.language
            },
            createdAt: now()
          };

          store.media.unshift(subMedia);
          store.assets.unshift(subAsset);

          const parsed = await parseSubtitleAsset({
            projectId: input.projectId,
            asset: subAsset,
            source: "uploaded"
          });
          store.evidence.unshift(...parsed.evidence);
          totalCueCount = parsed.cues.length;

          subtitleEvidenceGenerated = true;
          transcriptJob.status = "completed";
          transcriptJob.progress = 100;
          transcriptJob.stage = `Downloaded subtitle from ${best.provider} (${best.language}) · ${totalCueCount} cues · ASR skipped`;
          transcriptJob.output = {
            source: "online",
            provider: best.provider,
            language: best.language,
            cueCount: totalCueCount,
            skippedAsr: true
          };
          transcriptJob.updatedAt = now();
        } else {
          transcriptJob.stage = "No online subtitles found. Will fall back to ASR.";
        }
      } catch {
        transcriptJob.stage = "Online subtitle search failed. Will fall back to ASR.";
      }
    }

    // Step 3: Still no subtitles → ASR fallback
    const audioAsset = extraction.assets.find(
      (asset) => asset.kind === "extracted_audio"
    );

    if (!subtitleEvidenceGenerated && audioAsset) {
      transcriptJob.status = "running";
      transcriptJob.progress = 50;
      transcriptJob.stage = "Transcribing extracted audio with ASR adapter";
      transcriptJob.updatedAt = now();

      const transcription = await transcribeAudio({
        projectId: input.projectId,
        audioAsset,
        primaryLanguage: project.primaryLanguage
      });

      store.evidence.unshift(...transcription.evidence);

      transcriptJob.status = "completed";
      transcriptJob.progress = 100;
      transcriptJob.stage = `ASR transcript evidence generated by ${transcription.provider}`;
      transcriptJob.output = {
        segmentCount: transcription.segments.length,
        evidenceCount: transcription.evidence.length,
        provider: transcription.provider
      };
      transcriptJob.updatedAt = now();
    } else if (!subtitleEvidenceGenerated) {
      transcriptJob.status = "blocked";
      transcriptJob.progress = 0;
      transcriptJob.stage = "Blocked: no subtitles found and no audio track for ASR";
      transcriptJob.updatedAt = now();
    }

    const keyframes = extraction.assets.filter((asset) => asset.kind === "keyframe");

    visualJob.status = "running";
    visualJob.progress = 45;
    visualJob.stage = "Analyzing keyframes with mock vision/OCR adapters";
    visualJob.updatedAt = now();

    const visualAnalysis = await analyzeKeyframes({
      projectId: input.projectId,
      keyframes
    });

    store.evidence.unshift(...visualAnalysis.evidence);

    visualJob.status = "completed";
    visualJob.progress = 100;
    visualJob.stage = "Visual and OCR evidence generated";
    visualJob.output = {
      keyframeCount: keyframes.length,
      evidenceCount: visualAnalysis.evidence.length,
      providers: ["mock-vision-adapter", "mock-ocr-adapter"]
    };
    visualJob.updatedAt = now();

    scriptJob.status = "running";
    scriptJob.progress = 70;
    scriptJob.stage = "Synthesizing scene and beat draft from evidence";
    scriptJob.updatedAt = now();

    const projectEvidence = listEvidence(input.projectId);
    const scriptDraft = await synthesizeScript({
      projectId: input.projectId,
      durationMs: extraction.durationMs,
      evidence: projectEvidence
    });

    store.scenes = store.scenes.filter((scene) => scene.projectId !== input.projectId);
    store.scenes.unshift(...scriptDraft.scenes);

    project.status = "ready_for_review";
    scriptJob.status = "completed";
    scriptJob.progress = 100;
    scriptJob.stage = "Scene and beat draft generated";
    scriptJob.output = {
      sceneCount: scriptDraft.scenes.length,
      beatCount: scriptDraft.beatCount
    };
    scriptJob.updatedAt = now();
  } catch (error) {
    project.status = "failed";
    extractionJob.status = "failed";
    extractionJob.progress = 100;
    extractionJob.stage = "Media extraction failed";
    extractionJob.error =
      error instanceof Error ? error.message : "Unknown media extraction error";
    extractionJob.updatedAt = now();

    visualJob.status = "blocked";
    visualJob.progress = 0;
    visualJob.stage = "Blocked because media extraction failed";
    visualJob.updatedAt = now();

    transcriptJob.status = "blocked";
    transcriptJob.progress = 0;
    transcriptJob.stage = "Blocked because media extraction failed";
    transcriptJob.updatedAt = now();

    scriptJob.status = "blocked";
    scriptJob.progress = 0;
    scriptJob.stage = "Blocked because upstream evidence generation failed";
    scriptJob.updatedAt = now();
  }

  return {
    media,
    jobs: [ingestJob, extractionJob, transcriptJob, visualJob, scriptJob],
    assets: listMediaAssets(input.projectId),
    evidence: listEvidence(input.projectId),
    scenes: listScenes(input.projectId)
  };
}
