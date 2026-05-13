/**
 * Shooter.cn (pseudo-shooter) subtitle search adapter.
 *
 * Uses the Python wrapper at scripts/shooter_subtitle_search.py
 * to compute file hashes and call the shooter API.
 */

import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import type { SubtitleSearchAdapter, SubtitleSearchResult } from "./subtitle-adapter";

const execFileAsync = promisify(execFile);

function workspaceRoot() {
  return process.cwd().endsWith(join("apps", "web"))
    ? join(process.cwd(), "../..")
    : process.cwd();
}

type ShooterSubItem = {
  provider?: string;
  sourceId?: string;
  language?: string;
  ext?: string;
  filename?: string;
  content?: string;
  download_error?: string;
};

type ShooterResponse = {
  subtitles?: ShooterSubItem[];
  error?: string;
};

export class ShooterAdapter implements SubtitleSearchAdapter {
  async search(query: {
    filename?: string;
    fileHash?: string;
    fileSize?: number;
    durationMs?: number;
    languages: string[];
    filePath?: string;
  }): Promise<SubtitleSearchResult[]> {
    if (!query.filePath) {
      return [];
    }

    const scriptPath = join(workspaceRoot(), "apps/web/scripts/shooter_subtitle_search.py");
    const lang = query.languages[0] ?? "";

    try {
      const { stdout } = await execFileAsync(
        "uv",
        [
          "run",
          "python",
          scriptPath,
          "--video",
          query.filePath,
          "--language",
          lang
        ],
        {
          cwd: workspaceRoot(),
          timeout: 30000,
          maxBuffer: 20 * 1024 * 1024
        }
      );

      const body = JSON.parse(stdout) as ShooterResponse;
      if (body.error) {
        return [];
      }

      const subs = body.subtitles ?? [];
      return subs.map((sub) => ({
        provider: "shooter",
        sourceId: sub.sourceId ?? "",
        language: sub.language ?? "unknown",
        confidence: 0.82,
        downloadUrl: sub.sourceId,
        metadata: {
          filename: sub.filename,
          ext: sub.ext
        }
      }));
    } catch {
      return [];
    }
  }

  async download(result: SubtitleSearchResult): Promise<string> {
    const link = result.downloadUrl ?? result.sourceId;
    if (!link) {
      throw new Error("Shooter subtitle has no download URL");
    }

    try {
      const textResult = await execFileAsync(
        "python3",
        [
          "-c",
          `
import urllib.request, gzip, sys
req = urllib.request.Request('${link}', headers={'User-Agent': 'SVPlayer Build 279'})
with urllib.request.urlopen(req, timeout=30) as r:
    data = r.read()
if data[:2] == b'\\x1f\\x8b':
    data = gzip.decompress(data)
print(data.decode('utf-8', 'replace'), end='')
`
        ],
        { timeout: 30000, maxBuffer: 20 * 1024 * 1024 }
      );

      return textResult.stdout;
    } catch (error) {
      throw new Error(
        `Shooter download failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}

export async function createShooterAdapter(): Promise<SubtitleSearchAdapter> {
  return new ShooterAdapter();
}
