# Video-to-Script AI Workbench

Fresh pnpm workspace for a video-to-script product prototype.

## Scripts

- `pnpm install`
- `pnpm dev`
- `pnpm typecheck`
- `pnpm lint`

## Local Chinese ASR

Chinese projects default to the local Qwen3 ASR wrapper:

- Model: `/Users/lucas/Downloads/Projects/bedtimenews-rag/models/qwen-qwen3-asr-1.7b-8bit`
- Runtime project: `/Users/lucas/Downloads/Projects/bedtimenews-rag`
- Wrapper: `apps/web/scripts/qwen_asr_wrapper.py`
- Direct API: `POST /api/asr/transcribe` with multipart fields `file` and optional `primaryLanguage`

Useful overrides:

- `VTS_ASR_PROVIDER=qwen-local | openai`
- `VTS_QWEN_ASR_MODEL_PATH=/absolute/path/to/model`
- `VTS_QWEN_ASR_PROJECT_PATH=/absolute/path/to/uv/project`
- `VTS_QWEN_ASR_CONTEXT="专有名词 角色名 地名"`
- `VTS_QWEN_ASR_TIMEOUT_MS=1200000`

## Shot Detection

Media extraction uses the uv-managed PySceneDetect wrapper before extracting
keyframes:

- Wrapper: `apps/web/scripts/shot_detector.py`
- Default detector: `AdaptiveDetector`
- Keyframes are sampled per shot instead of every fixed 5 seconds

Useful overrides:

- `VTS_SHOT_DETECTOR=adaptive | content`
- `VTS_SHOT_THRESHOLD=3.0`
- `VTS_MIN_SHOT_LEN=0.6s`
- `VTS_MAX_SHOT_KEYFRAMES=120`
- `VTS_SHOT_DETECT_TIMEOUT_MS=300000`

## Product Docs

- `video-to-script-prd.md`
- `video-to-script-architecture.md`
- `video-to-script-implementation-plan.md`
