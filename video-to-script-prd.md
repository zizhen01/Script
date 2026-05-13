# PRD: Video-to-Script AI Workbench

## Problem Statement

Creators, editors, researchers, and production teams often need to turn finished video material into a usable script, scene list, character map, and story analysis. Today this is mostly manual: watching the video repeatedly, transcribing dialogue, identifying scene boundaries, naming characters, summarizing storylines, and exporting notes for writing or post-production workflows.

The goal is to reduce that manual reverse-engineering work by generating a timecoded, editable script draft from video, then letting the user verify and refine the result inside a synchronized video/script workbench.

The product should not behave like a black-box "one click final script" generator. Its value comes from producing a strong structured draft, preserving evidence, and making human correction fast.

## Solution

Build an AI-powered web app that ingests a video and generates:

- A timecoded script draft organized by scenes and beats.
- Dialogue, actions, scene descriptions, visual notes, and OCR-derived text.
- Character candidates based on face/person clustering, speaker cues, and dialogue context.
- A structured Story Bible containing storylines, character arcs, relationships, themes, chronology, and open questions.
- Evidence links from script and analysis back to source timecodes.
- Export formats for writers, reviewers, and post-production tools.

The core workflow is:

1. User uploads a 5-20 minute video or clip.
2. System extracts audio, subtitles, keyframes, OCR text, visual descriptions, and speaker/person signals.
3. AI generates a structured script draft using scenes and beats.
4. User reviews the draft in a workbench with video playback synchronized to script segments.
5. User confirms character names, fixes dialogue, and adjusts scene boundaries.
6. System regenerates the Story Bible from the corrected structure.
7. User exports Markdown, Fountain, PDF, CSV, and FCPXML marker outputs.

## User Stories

1. As a creator, I want to upload a video clip, so that I can generate a script draft without manually transcribing it.
2. As a writer, I want the generated script to be organized by scene, so that I can read and revise it like a real script.
3. As an editor, I want each script beat to link to a video timecode, so that I can verify the source quickly.
4. As a reviewer, I want to click a dialogue line and jump the video to that moment, so that I can check accuracy.
5. As a reviewer, I want video playback to highlight the current script beat, so that I can follow the generated script while watching.
6. As a user, I want dialogue to come primarily from ASR and be improved by subtitle data, so that the transcript is as accurate as possible.
7. As a user, I want conflicts between ASR and subtitles to be flagged, so that I can choose the correct version.
8. As a user, I want OCR text from the video to appear as evidence, so that on-screen messages, signs, documents, and titles are not lost.
9. As a writer, I want non-dialogue actions to be inferred from keyframes and visual descriptions, so that silent scenes are represented.
10. As a user, I want characters to be automatically clustered, so that repeated appearances of the same person are grouped.
11. As a user, I want suggested character names, so that I can confirm names instead of typing everything from scratch.
12. As a user, I want to rename a character globally, so that the whole script updates consistently.
13. As a user, I want to merge or split character clusters, so that I can correct person recognition mistakes.
14. As a writer, I want to adjust scene boundaries, so that the generated script matches the actual story structure.
15. As a user, I want the first Story Bible to be generated before review, so that I can navigate the material quickly.
16. As a user, I want the Story Bible to be regenerated after corrections, so that final analysis is based on verified data.
17. As a producer, I want a scene list with timecodes, so that I can review structure and production-relevant segments.
18. As a writer, I want a character list with goals, motivations, conflicts, and arcs, so that I can understand the story.
19. As a user, I want a relationship graph, so that I can see how characters connect.
20. As a user, I want relationship edges to link back to evidence scenes or beats, so that I can verify why the relationship was inferred.
21. As a story analyst, I want main and secondary storylines, so that I can understand narrative structure.
22. As a story analyst, I want each storyline to reference scenes and beats, so that analysis remains grounded in the video.
23. As a user, I want video order and story chronology to be separate, so that flashbacks and non-linear scenes can be represented.
24. As a user, I want AI to suggest chronology labels like "three years earlier" or "the next morning", so that I can build a usable story timeline.
25. As a user, I want to edit chronology manually, so that I can fix uncertain or complex narrative order.
26. As a reviewer, I want every beat to expose evidence, so that I can see ASR, subtitle, OCR, visual, speaker, and confidence inputs.
27. As a user, I want uncertain dialogue or character attribution to be marked, so that I can focus review effort where it matters.
28. As a user, I want version snapshots before major re-analysis, so that I can compare or recover previous results.
29. As a user, I want Markdown export, so that I can inspect, share, and version the complete output.
30. As a writer, I want Fountain export, so that I can bring the script into screenwriting workflows.
31. As a reviewer, I want PDF export, so that non-technical stakeholders can read the script and analysis.
32. As a producer, I want CSV exports for scenes and characters, so that I can use the data in planning tools.
33. As an editor, I want FCPXML marker export, so that scenes, beats, and story points can be brought into Final Cut Pro workflows.
34. As a DaVinci Resolve or Final Cut user, I want exchange-format support before native plugins, so that I can use the product without waiting for plugin integrations.
35. As a multilingual user, I want one primary source language per video, so that ASR and analysis stay reliable.
36. As a multilingual user, I want translated and bilingual exports, so that I can review or share the script in another language.
37. As a user, I want the system to process video asynchronously, so that I can leave long-running AI work in the background.
38. As a developer/operator, I want AI providers isolated behind adapters, so that ASR, vision, OCR, and LLM providers can be replaced without rewriting product logic.

## Implementation Decisions

- The MVP focuses on 5-20 minute videos or clips. Full-length films and long episodic workflows are deferred.
- The product is a web app with an asynchronous video/AI processing pipeline.
- The first version uses external model APIs rather than local model deployment.
- AI integrations are implemented behind provider adapters. Business logic should not directly depend on a single model vendor.
- The default pipeline should be fixed and reliable for MVP. Complex user-facing model selection is out of scope.
- The script is stored as structured data, not as one large Markdown document.
- `Scene` and `Beat` are the core editing and analysis units.
- `Project` represents one video-to-script workspace.
- `SourceMedia` represents original video, audio, subtitles, timeline metadata, and extracted assets.
- `Scene` contains timecode range, location/time metadata, participating characters, summary, playback order, and optional story chronology metadata.
- `Beat` contains timecode range, dialogue, action, event description, speaker/character references, evidence references, and confidence/conflict markers.
- `Character` contains clustering identity, confirmed name, candidate names, aliases, appearances, relationships, and story function.
- `Storyline` contains main/subplot labels, linked scenes/beats, conflict, progression, and resolution state.
- `Evidence` records source observations from ASR, subtitles, OCR, visual descriptions, speaker diarization, person clustering, and model confidence.
- `Export` records generated outputs and their format/version.
- Dialogue generation prioritizes ASR, uses subtitles to correct or supplement, and uses OCR for on-screen text.
- Visual understanding is lightweight in MVP: use keyframes or scene/beat representative frames, not exhaustive frame-by-frame analysis.
- The workbench centers on synchronized video and script editing.
- The user can click script content to seek video, and video playback should highlight the active beat.
- Character confirmation is a key review checkpoint. Users can confirm names, rename globally, merge clusters, and split incorrect clusters.
- Scene boundary review is a key review checkpoint. Users can merge/split scenes and then regenerate downstream analysis.
- Story analysis is generated twice: an initial navigational analysis, then a final analysis after user corrections.
- Story Bible output includes logline, synopsis, structure, storylines, character arcs, relationships, timeline, themes/motifs, open questions, and continuity notes.
- Story Bible claims should link back to scenes, beats, or timecodes where possible.
- The MVP includes a lightweight relationship graph with clickable evidence.
- The MVP distinguishes video playback order from story chronology for flashbacks, flashforwards, parallel timelines, and unknown temporal relationships.
- The MVP supports one primary language per video plus translated or bilingual exports.
- The MVP includes version snapshots, especially before re-analysis steps.
- The first professional editing integration uses exchange formats, not native plugins.
- Export priority is Markdown, Fountain, PDF, CSV, then FCPXML markers.

## Testing Decisions

- Tests should verify external behavior and data contracts, not internal model prompt wording.
- The pipeline should be testable with fixture media metadata and mocked AI adapter responses.
- The data model should be tested around scene/beat editing, character renaming, character merging/splitting, evidence references, and story re-analysis inputs.
- Export tests should snapshot stable outputs for Markdown, Fountain, CSV, and FCPXML marker generation.
- Workbench tests should cover timecode synchronization, beat highlighting, click-to-seek behavior, and correction flows.
- AI adapter tests should verify request/response normalization and error handling with mocked providers.
- Queue/job tests should verify idempotency, retry behavior, status transitions, and partial failure reporting.
- Story Bible tests should validate that analysis references existing scenes/beats/timecodes and does not produce orphaned claims.
- Import/export format tests should use small fixtures to avoid depending on large binary media in normal test runs.

## Out of Scope

- Full-length 90-120 minute films in MVP.
- Native Final Cut Pro or DaVinci Resolve plugins in the first phase.
- Real-time multi-user collaboration.
- Complex permissions, review roles, and collaborative comments.
- Automatic perfect identification of actor or character names.
- Heavy per-frame visual understanding.
- User-facing model routing, benchmarking, or cost optimization.
- Complex mixed-language handling where every sentence may have a different language.
- Fully automatic final-quality script generation without human review.
- Final Draft FDX export in the first version.

## Success Metrics

- A 10-minute video can produce a usable first script draft, scene list, character list, and Story Bible.
- The generated output reduces manual organization time by roughly 70%.
- Most scenes are usable with limited merge/split correction.
- Dialogue is timecoded and reviewable.
- Major characters are clustered well enough for fast user confirmation.
- The Story Bible captures the main storyline, key characters, conflicts, and turning points.
- Users can export a readable Markdown, Fountain, and PDF package after review.

## Further Notes

- The product should be positioned as a professional reverse-engineering and analysis workbench, not a magic generator.
- The user experience should make uncertainty visible instead of hiding it.
- Evidence visibility is central to trust.
- The architecture should keep AI provider choice replaceable while keeping the MVP product UI simple.
- Future expansion can add long-form media processing, native NLE plugins, collaboration, richer graph editing, local model support, and advanced cost/model routing.
