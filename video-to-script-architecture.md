# Architecture: Video-to-Script AI Workbench

## Goals

Build a web workbench that turns a 5-20 minute video into a structured, timecoded script and Story Bible. The system should be editable, evidence-backed, exportable, and designed around replaceable AI providers.

The architecture optimizes for:

- Structured data as the source of truth.
- Asynchronous media and AI processing.
- Provider adapters for ASR, vision, OCR, diarization, and LLM synthesis.
- Fast human review of uncertain output.
- Deterministic exports generated from reviewed project data.

## High-Level System

```mermaid
flowchart LR
  User["User"] --> Web["Web Workbench"]
  Web --> API["API Server"]
  API --> DB["Postgres"]
  API --> Storage["Object Storage"]
  API --> Queue["Job Queue"]
  Queue --> Worker["Pipeline Workers"]
  Worker --> Storage
  Worker --> DB
  Worker --> AI["AI Provider Adapters"]
  AI --> ASR["ASR API"]
  AI --> Vision["Vision API"]
  AI --> OCR["OCR API"]
  AI --> LLM["LLM API"]
  Worker --> Exporter["Export Renderers"]
  Exporter --> Storage
```

## Recommended Stack

- Frontend: Next.js, React, Tailwind CSS.
- API: Node.js service with typed route contracts.
- Queue: BullMQ + Redis.
- Database: Postgres.
- ORM/query layer: Prisma or Drizzle.
- Storage: S3-compatible object storage; local filesystem or MinIO for development.
- Media processing: ffmpeg.
- AI integration: provider adapters under a dedicated pipeline package.
- Package manager: pnpm.

The video pipeline should not run inside request/response handlers. Upload endpoints create jobs; workers do media extraction and AI calls.

## Core Domains

### Project

Represents one video-to-script workspace.

Responsibilities:

- Project metadata.
- Language and processing settings.
- Current processing status.
- Links to source media.
- Current script/story versions.
- Export history.

### Source Media

Represents uploaded and derived media assets.

Examples:

- Original video.
- Extracted audio.
- Embedded or uploaded subtitles.
- Keyframes.
- Frame contact sheets.
- Imported timeline metadata.

### Script Structure

`Scene` and `Beat` are the editing core.

- A scene is a narrative unit with a timecode range, location/time hints, participating characters, summary, screen order, and optional story chronology.
- A beat is the smallest editable script unit. It can contain dialogue, action, visual event, OCR-derived text, speaker references, character references, and evidence links.

### Character Model

Characters start as AI-generated clusters and become user-confirmed entities.

Important behaviors:

- Suggested names from dialogue/subtitle context.
- Global rename.
- Merge clusters.
- Split clusters.
- Track appearances by scene/beat.
- Attach relationship edges and story functions.

### Evidence Model

Evidence is the trust layer.

Evidence records should point to source observations:

- ASR segment.
- Subtitle cue.
- OCR result.
- Visual description.
- Speaker diarization segment.
- Person/face cluster observation.
- LLM inference with supporting input references.

Every important generated claim should be traceable to evidence where possible.

### Story Bible

The Story Bible is generated from structured script data, not raw video alone.

Sections:

- Logline.
- Synopsis.
- Structure/acts.
- Storylines.
- Character goals, motivations, conflicts, and arcs.
- Relationship graph.
- Playback order vs story chronology.
- Themes and motifs.
- Open questions.
- Continuity notes.

The initial Story Bible is a navigation aid. The final Story Bible is regenerated after user correction.

## Data Model Sketch

```mermaid
erDiagram
  Project ||--o{ SourceMedia : has
  Project ||--o{ ProcessingJob : has
  Project ||--o{ Scene : has
  Project ||--o{ Character : has
  Project ||--o{ StoryBibleVersion : has
  Project ||--o{ ExportArtifact : has

  SourceMedia ||--o{ MediaAsset : produces
  Scene ||--o{ Beat : contains
  Beat ||--o{ EvidenceLink : cites
  Evidence ||--o{ EvidenceLink : referenced_by
  Character ||--o{ CharacterAppearance : appears
  Scene ||--o{ CharacterAppearance : includes
  Beat ||--o{ CharacterAppearance : includes
  Character ||--o{ Relationship : source
  Character ||--o{ Relationship : target
  StoryBibleVersion ||--o{ Storyline : contains
  Storyline ||--o{ StoryReference : references
  Scene ||--o{ StoryReference : referenced_by
  Beat ||--o{ StoryReference : referenced_by
```

## Suggested Entities

### Project

- `id`
- `title`
- `primaryLanguage`
- `status`
- `durationMs`
- `createdAt`
- `updatedAt`

### SourceMedia

- `id`
- `projectId`
- `kind`: `video | audio | subtitle | timeline`
- `originalFilename`
- `storageKey`
- `mimeType`
- `durationMs`
- `metadata`

### MediaAsset

- `id`
- `sourceMediaId`
- `kind`: `extracted_audio | keyframe | subtitle_track | contact_sheet | waveform`
- `timeStartMs`
- `timeEndMs`
- `storageKey`
- `metadata`

### Scene

- `id`
- `projectId`
- `screenOrder`
- `storyOrder`
- `timeStartMs`
- `timeEndMs`
- `heading`
- `location`
- `timeOfDay`
- `summary`
- `temporalRelation`: `linear | flashback | flashforward | parallel | unknown`
- `storyTimeLabel`
- `reviewStatus`

### Beat

- `id`
- `sceneId`
- `order`
- `timeStartMs`
- `timeEndMs`
- `kind`: `dialogue | action | event | transition | text_on_screen`
- `text`
- `speakerCharacterId`
- `confidence`
- `reviewStatus`
- `conflictStatus`

### Character

- `id`
- `projectId`
- `displayName`
- `candidateNames`
- `aliases`
- `clusterRefs`
- `description`
- `storyFunction`
- `reviewStatus`

### Relationship

- `id`
- `projectId`
- `sourceCharacterId`
- `targetCharacterId`
- `type`
- `label`
- `strength`
- `evidenceSummary`
- `reviewStatus`

### Evidence

- `id`
- `projectId`
- `kind`: `asr | subtitle | ocr | visual | diarization | person_cluster | llm_inference`
- `timeStartMs`
- `timeEndMs`
- `text`
- `payload`
- `confidence`
- `provider`
- `providerRunId`

### EvidenceLink

- `id`
- `evidenceId`
- `targetType`: `scene | beat | character | relationship | storyline | story_bible_section`
- `targetId`
- `reason`

### ProcessingJob

- `id`
- `projectId`
- `kind`
- `status`: `queued | running | blocked | completed | failed | cancelled`
- `progress`
- `input`
- `output`
- `error`
- `attempts`
- `createdAt`
- `updatedAt`

### StoryBibleVersion

- `id`
- `projectId`
- `kind`: `initial | final | manual_regeneration`
- `status`
- `content`
- `createdFromScriptVersionId`
- `createdAt`

### ExportArtifact

- `id`
- `projectId`
- `format`: `markdown | fountain | pdf | csv | fcpxml_markers`
- `storageKey`
- `sourceVersion`
- `createdAt`

## Pipeline

### 1. Ingest

Inputs:

- Uploaded video.
- Optional subtitle file.
- Optional timeline metadata.

Outputs:

- Project.
- SourceMedia records.
- Initial processing job.

### 2. Media Extraction

Worker actions:

- Probe video metadata with ffmpeg.
- Extract audio.
- Extract embedded subtitles when available.
- Generate keyframes at scene/beat candidate intervals.
- Generate optional contact sheets for review.

Outputs:

- MediaAsset records.
- Normalized metadata.

### 3. Transcript Layer

Worker actions:

- Run ASR on extracted audio.
- Normalize segments to timecoded transcript.
- Import subtitle cues if available.
- Compare ASR and subtitles.
- Mark conflicts.

Outputs:

- Evidence records for ASR and subtitles.
- Candidate dialogue segments.

### 4. Visual Layer

Worker actions:

- Send keyframes or representative frame groups to vision adapter.
- Generate visual notes for action, location, visible characters, props, and mood.
- Run OCR on keyframes or rely on vision model OCR if reliable enough.

Outputs:

- Evidence records for visual observations and OCR.

### 5. Speaker And Character Layer

Worker actions:

- Run speaker diarization if available.
- Cluster visible people/faces if available.
- Link speaker segments, person clusters, visual observations, and dialogue context.
- Generate candidate character entities and names.

Outputs:

- Character records with review status.
- CharacterAppearance records.
- Evidence records for diarization/person clusters.

### 6. Script Synthesis

Worker actions:

- Combine transcript, subtitles, OCR, visual notes, character candidates, and timecode ranges.
- Generate scenes and beats.
- Attach evidence links.
- Mark uncertain speakers, conflicts, and low-confidence text.

Outputs:

- Scene records.
- Beat records.
- EvidenceLink records.
- Initial script version snapshot.

### 7. Initial Story Bible

Worker actions:

- Generate a navigational Story Bible from initial scenes/beats/characters.
- Link story claims to scene/beat/timecode references.

Outputs:

- Initial StoryBibleVersion.
- Storyline records.
- Relationship candidates.

### 8. Human Review Gates

User actions:

- Confirm/rename/merge/split characters.
- Correct dialogue.
- Adjust scene boundaries.
- Resolve ASR/subtitle conflicts.
- Review uncertain beats.

Outputs:

- Updated structured script data.
- Version snapshot before regeneration.

### 9. Final Story Bible Regeneration

Worker actions:

- Regenerate Story Bible from reviewed structure.
- Refresh relationships, storylines, chronology, themes, and continuity notes.

Outputs:

- Final StoryBibleVersion.
- Updated relationships/storylines.

### 10. Export

Worker actions:

- Render Markdown package.
- Render Fountain script.
- Render PDF review document.
- Render CSV scene/character/storyline tables.
- Render FCPXML markers.

Outputs:

- ExportArtifact records.
- Download URLs.

## AI Adapter Interfaces

Adapters should normalize provider-specific details into stable internal contracts.

```ts
type TimeRange = {
  startMs: number;
  endMs: number;
};

type TranscriptSegment = TimeRange & {
  text: string;
  speakerLabel?: string;
  confidence?: number;
};

type VisualObservation = TimeRange & {
  text: string;
  detectedText?: string[];
  characterHints?: string[];
  confidence?: number;
};

type ScriptSynthesisInput = {
  language: string;
  durationMs: number;
  transcript: TranscriptSegment[];
  subtitleCues: TranscriptSegment[];
  visualObservations: VisualObservation[];
  characterCandidates: CharacterCandidate[];
};
```

Recommended adapter boundaries:

- `AsrAdapter.transcribe(audioAsset): TranscriptSegment[]`
- `SubtitleAdapter.parse(source): TranscriptSegment[]`
- `VisionAdapter.describe(frames): VisualObservation[]`
- `OcrAdapter.extract(frames): OcrObservation[]`
- `DiarizationAdapter.segment(audioAsset): SpeakerSegment[]`
- `ScriptSynthesisAdapter.createScript(input): ScriptDraft`
- `StoryAnalysisAdapter.createStoryBible(input): StoryBibleDraft`

## API Surface

Initial API modules:

- `POST /projects`
- `GET /projects`
- `GET /projects/:id`
- `POST /projects/:id/media`
- `GET /projects/:id/jobs`
- `GET /projects/:id/scenes`
- `PATCH /projects/:id/scenes/:sceneId`
- `POST /projects/:id/scenes/:sceneId/split`
- `POST /projects/:id/scenes/merge`
- `GET /projects/:id/beats`
- `PATCH /projects/:id/beats/:beatId`
- `GET /projects/:id/characters`
- `PATCH /projects/:id/characters/:characterId`
- `POST /projects/:id/characters/merge`
- `POST /projects/:id/characters/:characterId/split`
- `GET /projects/:id/story-bible`
- `POST /projects/:id/story-bible/regenerate`
- `POST /projects/:id/exports`
- `GET /projects/:id/exports`

## Workbench Views

### Project Upload

- Upload media.
- Choose primary language.
- Optional subtitle/timeline input.
- Show processing limits and status.

### Script Workbench

- Left: video player.
- Right: scene/beat script editor.
- Bottom or side: scene list, character panel, story navigation.
- Click beat to seek video.
- Playback highlights active beat.
- Expand beat evidence.
- Mark conflicts as resolved.

### Character Review

- Character cards with candidate names, appearances, confidence, and source references.
- Rename globally.
- Merge/split clusters.
- Jump to appearances.

### Story Bible

- Structured sections.
- Scene/beat/timecode references.
- Relationship graph.
- Playback order vs story chronology.

### Exports

- Choose format.
- Show source version.
- Generate asynchronously.
- Download artifact.

## State And Versioning

Use explicit review statuses instead of relying on implicit edits.

Recommended statuses:

- `generated`
- `needs_review`
- `reviewed`
- `conflict`
- `rejected`

Before destructive transformations or story regeneration, create snapshots:

- Script snapshot.
- Character snapshot.
- Story Bible version.

MVP can store snapshots as JSON blobs. Later versions can move to granular event history.

## Failure Handling

The system should make partial results usable.

Examples:

- ASR succeeds but vision fails: generate dialogue-first script and mark missing visual evidence.
- Subtitles unavailable: continue with ASR only.
- OCR unavailable: continue without text-on-screen evidence.
- Story Bible generation fails: keep script draft editable and allow retry.
- Export fails: preserve project state and retry export only.

Each job should expose:

- Current stage.
- Progress.
- Retryable/non-retryable failure.
- Error summary suitable for the UI.

## Security And Storage Notes

- Store original media separately from derived assets.
- Use signed URLs for upload/download in product deployments.
- Keep provider API keys server-side.
- Log provider calls with run IDs and cost metadata where available.
- Avoid storing large AI payloads directly in frequently queried tables; store large raw payloads as JSON blobs or object storage artifacts if needed.

## MVP Build Slices

1. Project upload and async job shell.
2. ffmpeg metadata/audio/keyframe extraction.
3. ASR transcript ingestion and subtitle parsing.
4. Scene/beat draft generation from mocked AI output.
5. Script workbench with video-timecode synchronization.
6. Evidence panel for beats.
7. Character review: rename and merge.
8. Story Bible generation from structured script.
9. Markdown and Fountain export.
10. PDF, CSV, and FCPXML marker export.

## Open Questions

- Which provider should be the first default for ASR, vision, and LLM synthesis?
- Should the first prototype use real video processing or mocked media fixtures first?
- Do we want this as a fresh repo or inside an existing monorepo?
- Should local development use filesystem storage first, or start with MinIO/S3-compatible storage?
- Which export should be considered the first "definition of done": Markdown, Fountain, or PDF?
