import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { MediaAsset } from "@vts/domain";
import { transcribeAudio } from "../../../../lib/server/asr-adapter";

export const runtime = "nodejs";

function localStorageRoot() {
  return join(workspaceRoot(), "local-storage");
}

function workspaceRoot() {
  return process.cwd().endsWith(join("apps", "web"))
    ? join(process.cwd(), "../..")
    : process.cwd();
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  const primaryLanguage = String(formData.get("primaryLanguage") ?? "zh-CN");

  if (!(file instanceof File)) {
    return Response.json({ error: "Missing audio file" }, { status: 400 });
  }

  const requestId = `asr_${crypto.randomUUID()}`;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "audio.wav";
  const storageKey = `asr-api/${requestId}-${safeName}`;
  const storagePath = join(localStorageRoot(), storageKey);

  await mkdir(join(localStorageRoot(), "asr-api"), { recursive: true });
  await writeFile(storagePath, Buffer.from(await file.arrayBuffer()));

  const audioAsset: MediaAsset = {
    id: `asset_${crypto.randomUUID()}`,
    projectId: requestId,
    sourceMediaId: requestId,
    kind: "extracted_audio",
    storageKey,
    mimeType: file.type || "audio/wav",
    sizeBytes: file.size,
    timeStartMs: 0,
    timeEndMs: 0,
    createdAt: new Date().toISOString()
  };

  const result = await transcribeAudio({
    projectId: requestId,
    audioAsset,
    primaryLanguage
  });

  return Response.json({
    requestId,
    provider: result.provider,
    segments: result.segments,
    evidence: result.evidence
  });
}
