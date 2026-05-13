# Implementation Plan: Video-to-Script AI Workbench

## Strategy

Build the product as vertical slices. Each slice should produce something visible or testable, while keeping AI providers replaceable and media processing asynchronous.

The first milestone should prove the complete loop with mocked or minimal AI output:

Upload video -> create project -> process job -> generate scenes/beats -> edit in workbench -> export Markdown/Fountain.

After that, replace mocked steps with real adapters one by one.

## Phase 0: Project Foundation

### Goals

- Create the app shell and backend foundation.
- Establish database, queue, storage, and typed domain boundaries.
- Make it easy to test pipeline stages without real AI calls.

### Work Items

1. Scaffold pnpm workspace.
2. Add web app package.
3. Add API/worker package or service boundary.
4. Add shared domain package for script, media, story, and export types.
5. Add Postgres schema for projects, source media, scenes, beats, characters, evidence, jobs, and exports.
6. Add Redis/BullMQ job infrastructure.
7. Add object storage abstraction with local filesystem implementation for development.
8. Add feature flags/config for provider adapters.

### Acceptance Criteria

- A project can be created through API.
- A background job can be queued, run, and update status.
- Domain types are shared between API and frontend.
- Tests can run without real media or real AI API calls.

## Phase 1: Upload And Processing Shell

### Goals

- Let users upload a 5-20 minute video.
- Create source media records.
- Start an ingest job and expose progress.

### Work Items

1. Build project creation UI.
2. Build media upload UI with primary language selection.
3. Store uploaded video in object storage.
4. Create `SourceMedia` record.
5. Queue ingest job.
6. Show job status in project page.

### Acceptance Criteria

- User can create a project and upload one video.
- UI shows queued/running/completed/failed job status.
- Uploaded media can be played back in the workbench.

## Phase 2: Media Extraction

### Goals

- Extract metadata, audio, subtitles, and keyframes.

### Work Items

1. Add ffmpeg probe step.
2. Extract audio track.
3. Extract embedded subtitles when present.
4. Generate keyframes at fixed intervals for MVP.
5. Persist extracted assets as `MediaAsset` records.
6. Store extraction logs and failures on the job.

### Acceptance Criteria

- A processed video has duration, dimensions, audio asset, and keyframe assets.
- Extraction failures are visible and retryable.
- The pipeline can continue when subtitles are unavailable.

## Phase 3: Transcript Layer

### Goals

- Generate timecoded dialogue evidence.
- Normalize ASR and subtitle cues into one transcript layer.

### Work Items

1. Define `AsrAdapter` interface.
2. Implement mocked ASR adapter for fixtures.
3. Implement first real ASR adapter.
4. Parse subtitle cues into transcript segments.
5. Compare ASR/subtitle overlap.
6. Mark conflicts and confidence.
7. Store ASR/subtitle evidence records.

### Acceptance Criteria

- Transcript segments are timecoded.
- Subtitle cues appear as evidence when available.
- Conflicts are persisted and visible to the script synthesis step.

## Phase 4: Script Draft From Structured Inputs

### Goals

- Produce scenes and beats from transcript and mocked visual observations.
- Make structured data the source of truth.

### Work Items

1. Define script synthesis input/output contracts.
2. Implement mocked script synthesis adapter.
3. Implement scene creation from adapter output.
4. Implement beat creation from adapter output.
5. Attach evidence links to beats.
6. Add review statuses and conflict markers.

### Acceptance Criteria

- A project can generate scenes and beats without manual database edits.
- Each beat has a timecode range.
- Beats can cite evidence records.
- The output can be regenerated in a controlled development fixture.

## Phase 5: Script Workbench

### Goals

- Build the core review experience: synchronized video and script.

### Work Items

1. Build video player panel.
2. Build scene/beat script editor.
3. Implement click beat to seek video.
4. Implement active beat highlight during playback.
5. Implement inline beat text editing.
6. Implement evidence drawer per beat.
7. Implement ASR/subtitle conflict resolution UI.

### Acceptance Criteria

- User can review script while watching video.
- Clicking a beat seeks to the correct time.
- Playback highlights the current beat.
- Edited beat text persists.
- Evidence can be inspected from the beat.

## Phase 6: Character Review

### Goals

- Let users turn AI character candidates into confirmed story entities.

### Work Items

1. Define character candidate data shape.
2. Generate mocked character candidates from script.
3. Build character review panel.
4. Implement global rename.
5. Implement merge characters.
6. Implement basic split workflow.
7. Show appearances by scene/beat.

### Acceptance Criteria

- Renaming a character updates all related script references.
- Merging characters preserves appearances and relationships.
- Character appearances can jump back to script/video.

## Phase 7: Scene Boundary Review

### Goals

- Let users correct scene structure before final story analysis.

### Work Items

1. Implement scene heading editing.
2. Implement scene merge.
3. Implement scene split at beat boundary.
4. Implement scene order and story chronology fields.
5. Create snapshot before structural edits or regeneration.

### Acceptance Criteria

- User can merge adjacent scenes.
- User can split a scene using a selected beat.
- Story chronology can differ from playback order.
- Snapshots are created before regeneration.

## Phase 8: Story Bible

### Goals

- Generate structured story analysis from reviewed script data.

### Work Items

1. Define Story Bible schema.
2. Implement mocked story analysis adapter.
3. Implement first real LLM story analysis adapter.
4. Generate logline, synopsis, structure, storylines, character arcs, relationships, timeline, themes, open questions, and continuity notes.
5. Link story claims to scenes/beats/timecodes.
6. Build Story Bible view.
7. Build lightweight relationship graph.

### Acceptance Criteria

- Story Bible can be generated from current project state.
- Storylines reference existing scenes or beats.
- Relationship graph edges link to evidence.
- User can regenerate Story Bible after corrections.

## Phase 9: Exports

### Goals

- Generate useful artifacts from structured project data.

### Work Items

1. Implement Markdown renderer.
2. Implement Fountain renderer.
3. Implement PDF renderer.
4. Implement CSV scene/character/storyline renderers.
5. Implement FCPXML marker renderer.
6. Store export artifacts.
7. Add export UI.

### Acceptance Criteria

- Markdown export includes script, characters, Story Bible, and evidence/timecode references.
- Fountain export contains a clean screenplay draft.
- PDF export is readable for review.
- CSV exports can be opened in spreadsheet tools.
- FCPXML marker export contains scene/beat/story markers.

## Phase 10: Real Visual Layer

### Goals

- Improve action and non-dialogue beats using visual observations and OCR.

### Work Items

1. Define `VisionAdapter` contract.
2. Define `OcrAdapter` contract.
3. Implement first real visual adapter.
4. Implement OCR extraction from keyframes.
5. Store visual and OCR evidence.
6. Feed visual observations into script synthesis.

### Acceptance Criteria

- Silent or low-dialogue scenes include action descriptions.
- On-screen text appears as evidence.
- Script synthesis can cite visual and OCR records.

## Phase 11: Hardening

### Goals

- Make the MVP reliable enough for repeated test videos.

### Work Items

1. Add retry policies per job stage.
2. Add cancellation.
3. Add partial-result handling.
4. Add provider error normalization.
5. Add cost/run metadata for AI calls.
6. Add fixtures and regression tests for pipeline stages.
7. Add basic performance checks for large scene/beat lists.

### Acceptance Criteria

- Failed stages can be retried without corrupting project data.
- Partial results remain visible and editable.
- Tests cover core data transformations and exports.

## Suggested First Development Order

1. Phase 0.
2. Phase 1.
3. Phase 4 with mocked AI output.
4. Phase 5.
5. Phase 9 Markdown/Fountain only.
6. Phase 2.
7. Phase 3 real ASR.
8. Phase 6.
9. Phase 7.
10. Phase 8.
11. Phase 10.
12. Phase 9 remaining formats.
13. Phase 11.

This order gives a usable product loop early, then deepens the AI pipeline.

## Key Risks

- AI output may be inconsistent unless schemas are strict and validated.
- Long videos can make job processing, editing performance, and cost unpredictable.
- Character clustering may be weaker than users expect; the UI must make correction fast.
- Story analysis can hallucinate if it is not forced to reference scene/beat evidence.
- Export formats can drift unless generated from structured data and covered by tests.

## Next Decision

Before coding, choose the repo shape:

- Fresh repo for this product.
- New package/app inside an existing monorepo.
- Prototype first in a minimal local app, then migrate.

Recommended answer: start as a fresh pnpm workspace unless there is an existing product shell this should join.
