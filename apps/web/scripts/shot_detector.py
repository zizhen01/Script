#!/usr/bin/env python3
"""Detect shot candidates with PySceneDetect and print clean JSON."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def _timecode_to_ms(timecode: Any) -> int:
    return round(float(timecode.get_seconds()) * 1000)


def _timecode_to_frames(timecode: Any) -> int:
    return int(timecode.get_frames())


def detect_shots(
    video_path: Path,
    detector: str,
    threshold: float,
    min_scene_len: str,
    duration_ms: int | None,
) -> list[dict[str, Any]]:
    from scenedetect import SceneManager, open_video
    from scenedetect.detectors import AdaptiveDetector, ContentDetector

    video = open_video(str(video_path))
    scene_manager = SceneManager()

    if detector == "content":
        scene_manager.add_detector(
            ContentDetector(threshold=threshold, min_scene_len=min_scene_len)
        )
        detector_name = "pyscenedetect-content"
    else:
        scene_manager.add_detector(
            AdaptiveDetector(
                adaptive_threshold=threshold,
                min_scene_len=min_scene_len,
            )
        )
        detector_name = "pyscenedetect-adaptive"

    scene_manager.detect_scenes(video)
    scene_list = scene_manager.get_scene_list()

    if not scene_list:
        end_ms = duration_ms or 0
        return [
            {
                "index": 1,
                "timeStartMs": 0,
                "timeEndMs": end_ms,
                "startFrame": 0,
                "endFrame": 0,
                "detector": detector_name,
                "confidence": 0.35,
            }
        ]

    shots = []
    for index, (start, end) in enumerate(scene_list, start=1):
        start_ms = _timecode_to_ms(start)
        end_ms = _timecode_to_ms(end)
        if duration_ms is not None:
            end_ms = min(end_ms, duration_ms)

        if end_ms <= start_ms:
            continue

        shots.append(
            {
                "index": index,
                "timeStartMs": start_ms,
                "timeEndMs": end_ms,
                "startFrame": _timecode_to_frames(start),
                "endFrame": _timecode_to_frames(end),
                "detector": detector_name,
                "confidence": 0.78 if detector == "adaptive" else 0.72,
            }
        )

    return shots


def main() -> int:
    parser = argparse.ArgumentParser(description="Detect video shot candidates")
    parser.add_argument("--video", required=True, help="Path to input video")
    parser.add_argument("--detector", choices=["adaptive", "content"], default="adaptive")
    parser.add_argument("--threshold", type=float, default=3.0)
    parser.add_argument("--min-scene-len", default="0.6s")
    parser.add_argument("--duration-ms", type=int, default=None)
    args = parser.parse_args()

    video_path = Path(args.video)
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    shots = detect_shots(
        video_path=video_path,
        detector=args.detector,
        threshold=args.threshold,
        min_scene_len=args.min_scene_len,
        duration_ms=args.duration_ms,
    )

    print(
        json.dumps(
            {
                "detector": f"pyscenedetect-{args.detector}",
                "shots": shots,
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
