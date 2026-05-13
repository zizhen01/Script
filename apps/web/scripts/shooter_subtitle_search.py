#!/usr/bin/env python3
"""Search subtitles from shooter.cn (pseudo-shooter) API."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import sys
from pathlib import Path
from typing import Any

import urllib.request


def _shooter_hash(video_path: Path) -> str:
    """Compute shooter.cn file hash from 4 chunks of the video."""
    size = video_path.stat().st_size
    if size < 8192:
        # Fallback for very small files
        digest = hashlib.md5(video_path.read_bytes()).digest()
        return base64.b64encode(digest).decode("ascii")

    chunks: list[bytes] = []
    with video_path.open("rb") as f:
        # Chunk 1: skip first 4K, read next 4K
        f.seek(4096)
        chunks.append(f.read(4096))

        # Chunk 2: 1/3 position
        f.seek(size // 3)
        chunks.append(f.read(4096))

        # Chunk 3: 2/3 position
        f.seek(size // 3 * 2)
        chunks.append(f.read(4096))

        # Chunk 4: 8K from end
        f.seek(max(0, size - 8192))
        chunks.append(f.read(4096))

    # Hash each chunk separately, concatenate, then base64
    digests = b"".join(hashlib.md5(chunk).digest() for chunk in chunks)
    return base64.b64encode(digests).decode("ascii")


def _lang_code(primary: str | None) -> str:
    mapping = {
        "zh-CN": "chn",
        "zh-TW": "chn",
        "en": "eng",
        "ja": "jpn",
        "ko": "kor",
    }
    if not primary:
        return "chn"
    return mapping.get(primary, primary)


def search_subtitles(
    video_path: Path,
    primary_language: str | None = None,
) -> list[dict[str, Any]]:
    filehash = _shooter_hash(video_path)
    lang = _lang_code(primary_language)

    boundary = "----VtsFormBoundary"
    fields = {
        "pathinfo": video_path.name,
        "filehash": filehash,
        "vhash": "",
        "lang": lang,
    }

    body_lines: list[bytes] = []
    for name, value in fields.items():
        body_lines.append(f"--{boundary}".encode())
        body_lines.append(f'Content-Disposition: form-data; name="{name}"'.encode())
        body_lines.append(b"")
        body_lines.append(value.encode())
    body_lines.append(f"--{boundary}--".encode())
    body = b"\r\n".join(body_lines)

    req = urllib.request.Request(
        "http://svplayer.shooter.cn/api/subapi.php",
        data=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "SVPlayer Build 279",
            "Accept": "*/*",
        },
        method="POST",
    )

    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()

    if not data:
        return []

    try:
        result = json.loads(data.decode("utf-8", "replace"))
    except json.JSONDecodeError:
        return []

    if not isinstance(result, list):
        return []

    subtitles: list[dict[str, Any]] = []
    for item in result:
        if not isinstance(item, dict):
            continue
        for sub in item.get("Files", []):
            if not isinstance(sub, dict):
                continue
            link = sub.get("Link", "")
            ext = sub.get("Ext", "srt")
            subtitles.append({
                "provider": "shooter",
                "sourceId": link,
                "language": lang,
                "ext": ext,
                "filename": sub.get("FileName", ""),
            })

    return subtitles


def download_subtitle(link: str) -> str:
    req = urllib.request.Request(
        link,
        headers={
            "User-Agent": "SVPlayer Build 279",
            "Accept": "*/*",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()

    # Shooter returns gzip sometimes
    if data[:2] == b"\x1f\x8b":
        import gzip
        data = gzip.decompress(data)

    return data.decode("utf-8", "replace")


def main() -> int:
    parser = argparse.ArgumentParser(description="Search subtitles from shooter.cn")
    parser.add_argument("--video", required=True, help="Path to video file")
    parser.add_argument("--language", default="", help="Primary language code")
    parser.add_argument("--download", action="store_true", help="Download first subtitle")
    args = parser.parse_args()

    video_path = Path(args.video)
    if not video_path.exists():
        print(json.dumps({"error": f"Video not found: {video_path}"}, ensure_ascii=False))
        return 1

    results = search_subtitles(video_path, args.language or None)

    if args.download and results:
        try:
            text = download_subtitle(results[0]["sourceId"])
            results[0]["content"] = text
        except Exception as exc:
            results[0]["download_error"] = str(exc)

    print(json.dumps({"subtitles": results}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
