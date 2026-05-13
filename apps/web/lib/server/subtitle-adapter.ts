/**
 * Subtitle adapter: parse subtitle assets into evidence.
 * Also defines the interface for online subtitle search (future).
 */

import { readFile } from "node:fs/promises";
import type { Evidence, MediaAsset } from "@vts/domain";
import { parseSubtitle } from "./subtitle-parser";

export type SubtitleSearchResult = {
  provider: string;
  sourceId: string;
  language: string;
  confidence: number;
  downloadUrl?: string;
  metadata: Record<string, unknown>;
};

export interface SubtitleSearchAdapter {
  search(query: {
    filename?: string;
    fileHash?: string;
    fileSize?: number;
    durationMs?: number;
    languages: string[];
    filePath?: string;
  }): Promise<SubtitleSearchResult[]>;

  download(result: SubtitleSearchResult): Promise<string>; // returns subtitle text
}

// Placeholder for future online subtitle search integration
// (e.g. OpenSubtitles, subliminal, etc.)
export const mockSubtitleSearchAdapter: SubtitleSearchAdapter = {
  async search() {
    return [];
  },
  async download() {
    throw new Error("Mock subtitle search adapter: download not implemented");
  }
};

class CompositeSubtitleAdapter implements SubtitleSearchAdapter {
  private adapters: SubtitleSearchAdapter[];

  constructor(adapters: SubtitleSearchAdapter[]) {
    this.adapters = adapters;
  }

  async search(query: {
    filename?: string;
    fileHash?: string;
    fileSize?: number;
    durationMs?: number;
    languages: string[];
    filePath?: string;
  }): Promise<SubtitleSearchResult[]> {
    const results = await Promise.all(
      this.adapters.map(async (adapter) => {
        try {
          return await adapter.search(query);
        } catch {
          return [];
        }
      })
    );
    const merged = results.flat();
    merged.sort((a, b) => b.confidence - a.confidence);
    return merged;
  }

  async download(result: SubtitleSearchResult): Promise<string> {
    const adapter = this.adapters.find(
      (a) => a.constructor.name.toLowerCase().includes(result.provider) || result.provider === "opensubtitles"
    );
    if (!adapter) {
      throw new Error(`No adapter found for provider: ${result.provider}`);
    }
    return adapter.download(result);
  }
}

export async function getSubtitleSearchAdapter(): Promise<SubtitleSearchAdapter> {
  const { createOpenSubtitlesAdapter } = await import("./opensubtitles-adapter");
  const { createShooterAdapter } = await import("./shooter-adapter");

  const adapters: SubtitleSearchAdapter[] = [];

  const osAdapter = await createOpenSubtitlesAdapter();
  if (osAdapter) adapters.push(osAdapter);

  const shooterAdapter = await createShooterAdapter();
  adapters.push(shooterAdapter);

  if (adapters.length === 0) {
    return mockSubtitleSearchAdapter;
  }

  if (adapters.length === 1) {
    return adapters[0];
  }

  return new CompositeSubtitleAdapter(adapters);
}

export type SubtitleParseResult = {
  cues: Array<{
    index: number;
    timeStartMs: number;
    timeEndMs: number;
    text: string;
  }>;
  evidence: Evidence[];
  source: "embedded" | "uploaded";
  language?: string;
  provider: string;
};

export async function parseSubtitleAsset(input: {
  projectId: string;
  asset: MediaAsset;
  source: "embedded" | "uploaded";
}): Promise<SubtitleParseResult> {
  const { join } = await import("node:path");

  function workspaceRoot() {
    return process.cwd().endsWith(join("apps", "web"))
      ? join(process.cwd(), "../..")
      : process.cwd();
  }

  function localStorageRoot() {
    return join(workspaceRoot(), "local-storage");
  }

  const filePath = join(localStorageRoot(), input.asset.storageKey);
  const raw = await readFile(filePath, "utf-8");
  const cues = parseSubtitle(raw);
  const language =
    (input.asset.metadata?.language as string | undefined) ?? input.asset.metadata?.lang as string | undefined;

  const evidence: Evidence[] = cues.map((cue) => ({
    id: `evidence_${crypto.randomUUID()}`,
    projectId: input.projectId,
    kind: "subtitle",
    text: cue.text,
    confidence: 0.92,
    provider: input.source === "embedded" ? "embedded-subtitle" : "uploaded-subtitle",
    timeStartMs: cue.timeStartMs,
    timeEndMs: cue.timeEndMs
  }));

  return {
    cues,
    evidence,
    source: input.source,
    language,
    provider: input.source === "embedded" ? "embedded-subtitle" : "uploaded-subtitle"
  };
}
