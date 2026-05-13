#!/usr/bin/env python3
"""Small JSON wrapper around mlx-qwen3-asr for the Next.js ASR adapter."""

from __future__ import annotations

import argparse
import contextlib
import io
import json
import sys
import time
from pathlib import Path
from typing import Any


def _to_plain_chunk(chunk: Any) -> dict[str, Any]:
    if isinstance(chunk, dict):
        return chunk

    return {
        "text": getattr(chunk, "text", ""),
        "start": getattr(chunk, "start", 0),
        "end": getattr(chunk, "end", 0),
        "chunk_index": getattr(chunk, "chunk_index", None),
        "language": getattr(chunk, "language", None),
        "finish_reason": getattr(chunk, "finish_reason", None),
        "generated_tokens": getattr(chunk, "generated_tokens", None),
        "max_new_tokens": getattr(chunk, "max_new_tokens", None),
    }


def _to_plain_segment(segment: Any) -> dict[str, Any]:
    if isinstance(segment, dict):
        return segment

    return {
        "text": getattr(segment, "text", ""),
        "start": getattr(segment, "start", 0),
        "end": getattr(segment, "end", 0),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Transcribe audio with local Qwen3 ASR")
    parser.add_argument("--audio", required=True, help="Path to extracted audio file")
    parser.add_argument("--model", required=True, help="Path to mlx-qwen3-asr model")
    parser.add_argument("--language", default="Chinese", help="Qwen ASR language name")
    parser.add_argument("--context", default="", help="Optional ASR context vocabulary")
    parser.add_argument("--timestamps", action="store_true", help="Return timestamp segments")
    parser.add_argument("--verbose", action="store_true", help="Enable mlx-qwen3-asr verbose mode")
    args = parser.parse_args()

    audio_path = Path(args.audio)
    model_path = Path(args.model)

    if not audio_path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    if not model_path.exists():
        raise FileNotFoundError(f"Qwen ASR model not found: {model_path}")

    import mlx_qwen3_asr

    started_at = time.time()

    # The library prints progress to stdout. Keep stdout as clean JSON for Node.
    captured_stdout = io.StringIO()
    with contextlib.redirect_stdout(captured_stdout):
        result = mlx_qwen3_asr.transcribe(
            str(audio_path),
            model=str(model_path),
            language=args.language,
            context=args.context,
            return_chunks=True,
            return_timestamps=args.timestamps,
            forced_aligner=None,
            verbose=args.verbose,
        )

    logs = captured_stdout.getvalue().strip()
    if logs:
        print(logs, file=sys.stderr)

    chunks = [_to_plain_chunk(chunk) for chunk in getattr(result, "chunks", [])]
    segments = [
        _to_plain_segment(segment)
        for segment in getattr(result, "segments", [])
    ]

    duration = 0.0
    if chunks:
        duration = float(chunks[-1].get("end") or 0)
    elif segments:
        duration = float(segments[-1].get("end") or 0)

    payload = {
        "text": getattr(result, "text", ""),
        "language": getattr(result, "language", args.language),
        "duration": duration,
        "chunks": chunks,
        "segments": segments,
        "stats": {
            "chunk_count": len(chunks),
            "segment_count": len(segments),
            "audio_duration_sec": duration,
            "transcribe_time_sec": round(time.time() - started_at, 2),
            "model": str(model_path),
        },
    }

    print(json.dumps(payload, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
