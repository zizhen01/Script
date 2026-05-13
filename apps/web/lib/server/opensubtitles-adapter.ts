/**
 * OpenSubtitles.com REST API (v1) adapter.
 *
 * Environment:
 *   OPENSUBTITLES_API_KEY    – required for search
 *   OPENSUBTITLES_USERNAME   – optional, enables download
 *   OPENSUBTITLES_PASSWORD   – optional, enables download
 *
 * Search works with API key only.
 * Download requires login (JWT) on the free tier.
 */

import { createHash } from "node:crypto";
import { open, stat } from "node:fs/promises";
import type { SubtitleSearchAdapter, SubtitleSearchResult } from "./subtitle-adapter";

const API_BASE = "https://api.opensubtitles.com/api/v1";

function apiKey(): string | undefined {
  return process.env.OPENSUBTITLES_API_KEY;
}

function userAgent(): string {
  return process.env.VTS_OPENSUBTITLES_USER_AGENT ?? "VideoToScript/0.0.0";
}

function osLanguageCode(primary?: string): string {
  const map: Record<string, string> = {
    "zh-CN": "zh-cn",
    "zh-TW": "zh-tw",
    en: "en",
    ja: "ja",
    ko: "ko"
  };
  return primary ? (map[primary] ?? primary) : "zh-cn";
}

async function computeMovieHash(filePath: string): Promise<string> {
  const CHUNK = 64 * 1024; // 64 KB
  const handle = await open(filePath, "r");
  try {
    const info = await handle.stat();
    const size = info.size;

    const sizeBuf = Buffer.allocUnsafe(8);
    sizeBuf.writeBigUInt64LE(BigInt(size), 0);

    const headLen = Math.min(CHUNK, size);
    const headBuf = Buffer.allocUnsafe(headLen);
    await handle.read(headBuf, 0, headLen, 0);

    const tailOffset = Math.max(0, size - CHUNK);
    const tailLen = Math.min(CHUNK, size);
    const tailBuf = Buffer.allocUnsafe(tailLen);
    await handle.read(tailBuf, 0, tailLen, tailOffset);

    const combined = Buffer.concat([sizeBuf, headBuf, tailBuf]);
    return createHash("md5").update(combined).digest("hex");
  } finally {
    await handle.close();
  }
}

type OsSubtitleItem = {
  id?: string;
  attributes?: {
    subtitle_id?: string;
    language?: string;
    release?: string;
    uploader?: {
      name?: string;
    };
    ratings?: number;
    download_count?: number;
    files?: Array<{
      file_id?: number;
      cd_number?: number;
      file_name?: string;
    }>;
  };
};

type OsSearchResponse = {
  data?: OsSubtitleItem[];
  total_pages?: number;
  total_count?: number;
};

type OsLoginResponse = {
  token?: string;
  user?: unknown;
};

type OsDownloadResponse = {
  link?: string;
  file_name?: string;
  requests?: number;
  remaining?: number;
  message?: string;
};

async function osLogin(): Promise<string | null> {
  const username = process.env.OPENSUBTITLES_USERNAME;
  const password = process.env.OPENSUBTITLES_PASSWORD;
  const key = apiKey();

  if (!username || !password || !key) return null;

  const response = await fetch(`${API_BASE}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Api-Key": key,
      "User-Agent": userAgent()
    },
    body: JSON.stringify({ username, password })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenSubtitles login failed: ${response.status} ${text}`);
  }

  const body = (await response.json()) as OsLoginResponse;
  return body.token ?? null;
}

async function osSearch(params: {
  moviehash?: string;
  query?: string;
  languages?: string;
  moviebytesize?: number;
  year?: number;
  season_number?: number;
  episode_number?: number;
}): Promise<OsSubtitleItem[]> {
  const key = apiKey();
  if (!key) {
    throw new Error("OpenSubtitles API key missing. Set OPENSUBTITLES_API_KEY.");
  }

  const searchParams = new URLSearchParams();
  if (params.moviehash) searchParams.set("moviehash", params.moviehash);
  if (params.query) searchParams.set("query", params.query);
  if (params.languages) searchParams.set("languages", params.languages);
  if (params.moviebytesize) searchParams.set("moviebytesize", String(params.moviebytesize));
  if (params.year) searchParams.set("year", String(params.year));
  if (params.season_number) searchParams.set("season_number", String(params.season_number));
  if (params.episode_number) searchParams.set("episode_number", String(params.episode_number));

  const response = await fetch(`${API_BASE}/subtitles?${searchParams.toString()}`, {
    headers: {
      "Api-Key": key,
      "User-Agent": userAgent(),
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenSubtitles search failed: ${response.status} ${text}`);
  }

  const body = (await response.json()) as OsSearchResponse;
  return body.data ?? [];
}

async function osDownload(fileId: number): Promise<OsDownloadResponse> {
  const key = apiKey();
  if (!key) {
    throw new Error("OpenSubtitles API key missing. Set OPENSUBTITLES_API_KEY.");
  }

  const token = await osLogin();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Api-Key": key,
    "User-Agent": userAgent(),
    Accept: "application/json"
  };
  if (token) {
    headers.Authorization = token;
  }

  const response = await fetch(`${API_BASE}/download`, {
    method: "POST",
    headers,
    body: JSON.stringify({ file_id: fileId })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenSubtitles download failed: ${response.status} ${text}`);
  }

  return (await response.json()) as OsDownloadResponse;
}

export class OpenSubtitlesAdapter implements SubtitleSearchAdapter {
  async search(query: {
    filename?: string;
    fileHash?: string;
    fileSize?: number;
    durationMs?: number;
    languages: string[];
    filePath?: string;
  }): Promise<SubtitleSearchResult[]> {
    const key = apiKey();
    if (!key) {
      return [];
    }

    let moviehash = query.fileHash;
    let moviebytesize = query.fileSize;

    if (!moviehash && query.filePath) {
      try {
        const info = await stat(query.filePath);
        moviebytesize = info.size;
        moviehash = await computeMovieHash(query.filePath);
      } catch {
        // ignore hash failure, fall back to name search
      }
    }

    const langCodes = query.languages.map(osLanguageCode).join(",");
    const baseName = query.filename ? query.filename.replace(/\.[^.]+$/, "") : undefined;

    const items = await osSearch({
      moviehash,
      query: baseName,
      languages: langCodes,
      moviebytesize
    });

    const results: SubtitleSearchResult[] = [];
    for (const item of items) {
      const attr = item.attributes;
      if (!attr) continue;
      const file = attr.files?.[0];
      if (!file?.file_id) continue;

      results.push({
        provider: "opensubtitles",
        sourceId: String(file.file_id),
        language: attr.language ?? "unknown",
        confidence: Math.min(0.5 + (attr.download_count ?? 0) / 10000, 0.95),
        downloadUrl: undefined,
        metadata: {
          subtitleId: attr.subtitle_id,
          release: attr.release,
          uploader: attr.uploader?.name,
          ratings: attr.ratings,
          downloadCount: attr.download_count,
          fileName: file.file_name,
          moviehashMatch: Boolean(moviehash)
        }
      });
    }

    // Sort by confidence descending
    results.sort((a, b) => b.confidence - a.confidence);
    return results;
  }

  async download(result: SubtitleSearchResult): Promise<string> {
    const fileId = Number(result.sourceId);
    if (!Number.isFinite(fileId)) {
      throw new Error("Invalid OpenSubtitles file_id");
    }

    const downloadInfo = await osDownload(fileId);
    if (!downloadInfo.link) {
      throw new Error("OpenSubtitles returned no download link");
    }

    const response = await fetch(downloadInfo.link);
    if (!response.ok) {
      throw new Error(`Subtitle download failed: ${response.status}`);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    // OpenSubtitles returns gzipped SRT files sometimes
    const isGzip = buffer[0] === 0x1f && buffer[1] === 0x8b;
    if (isGzip) {
      const { gunzipSync } = await import("node:zlib");
      return gunzipSync(buffer).toString("utf-8");
    }

    return buffer.toString("utf-8");
  }
}

export async function createOpenSubtitlesAdapter(): Promise<SubtitleSearchAdapter | null> {
  if (!apiKey()) return null;
  return new OpenSubtitlesAdapter();
}
