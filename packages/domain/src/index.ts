export type ReviewStatus =
  | "generated"
  | "needs_review"
  | "reviewed"
  | "conflict"
  | "rejected";

export type TimeRange = {
  timeStartMs: number;
  timeEndMs: number;
};

export type ProjectStatus =
  | "draft"
  | "queued"
  | "processing"
  | "ready_for_review"
  | "reviewed"
  | "failed";

export type Project = {
  id: string;
  title: string;
  primaryLanguage: string;
  status: ProjectStatus;
  durationMs: number;
};

export type SourceMediaKind = "video" | "audio" | "subtitle" | "timeline";

export type SourceMedia = {
  id: string;
  projectId: string;
  kind: SourceMediaKind;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  durationMs?: number;
  createdAt: string;
};

export type MediaAssetKind =
  | "extracted_audio"
  | "keyframe"
  | "subtitle_track"
  | "contact_sheet"
  | "waveform";

export type MediaAsset = TimeRange & {
  id: string;
  sourceMediaId: string;
  projectId: string;
  kind: MediaAssetKind;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type ProcessingJobKind =
  | "ingest"
  | "media_extraction"
  | "visual_analysis"
  | "transcript"
  | "script_synthesis"
  | "story_analysis"
  | "export";

export type ProcessingJobStatus =
  | "queued"
  | "running"
  | "blocked"
  | "completed"
  | "failed"
  | "cancelled";

export type ProcessingJob = {
  id: string;
  projectId: string;
  kind: ProcessingJobKind;
  status: ProcessingJobStatus;
  progress: number;
  stage: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  createdAt: string;
  updatedAt: string;
};

export type BeatKind =
  | "dialogue"
  | "action"
  | "event"
  | "transition"
  | "text_on_screen";

export type ConflictStatus = "none" | "conflict" | "resolved";

export type Beat = TimeRange & {
  id: string;
  sceneId: string;
  order: number;
  kind: BeatKind;
  text: string;
  speaker?: string;
  speakerCharacterId?: string;
  confidence: number;
  reviewStatus: ReviewStatus;
  conflictStatus: ConflictStatus;
  evidenceIds: string[];
};

export type TemporalRelation =
  | "linear"
  | "flashback"
  | "flashforward"
  | "parallel"
  | "unknown";

export type Scene = TimeRange & {
  id: string;
  projectId: string;
  screenOrder: number;
  storyOrder?: number;
  heading: string;
  location?: string;
  timeOfDay?: string;
  summary: string;
  temporalRelation: TemporalRelation;
  storyTimeLabel?: string;
  reviewStatus: ReviewStatus;
  beats: Beat[];
};

export type Character = {
  id: string;
  projectId: string;
  displayName: string;
  candidateNames: string[];
  aliases: string[];
  description: string;
  storyFunction: string;
  appearances: number;
  reviewStatus: ReviewStatus;
};

export type EvidenceKind =
  | "asr"
  | "subtitle"
  | "ocr"
  | "visual"
  | "diarization"
  | "person_cluster"
  | "llm_inference";

export type Evidence = TimeRange & {
  id: string;
  projectId: string;
  kind: EvidenceKind;
  text: string;
  confidence: number;
  provider: string;
};

export type StoryBible = {
  id: string;
  projectId: string;
  kind: "initial" | "final" | "manual_regeneration";
  logline: string;
  synopsis: string;
  storylines: string[];
  timeline: string[];
  themes: string[];
  openQuestions: string[];
};
