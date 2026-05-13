import { stat } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import {
  getProject,
  listMedia,
  saveUploadedSubtitle
} from "../../../../../../lib/server/mock-store";
import { getSubtitleSearchAdapter } from "../../../../../../lib/server/subtitle-adapter";

function workspaceRoot() {
  return process.cwd().endsWith(join("apps", "web"))
    ? join(process.cwd(), "../..")
    : process.cwd();
}

function localStorageRoot() {
  return join(workspaceRoot(), "local-storage");
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const body = (await request.json()) as {
    languages?: string[];
  };

  const project = getProject(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // Find the first video media for this project
  const mediaList = listMedia(projectId);
  const videoMedia = mediaList.find((m) => m.kind === "video");
  if (!videoMedia) {
    return NextResponse.json(
      { error: "No video file found for this project. Upload a video first." },
      { status: 400 }
    );
  }

  const filePath = join(localStorageRoot(), videoMedia.storageKey);
  let fileSize = videoMedia.sizeBytes;
  try {
    const info = await stat(filePath);
    fileSize = info.size;
  } catch {
    // use stored size
  }

  const adapter = await getSubtitleSearchAdapter();

  try {
    const results = await adapter.search({
      filename: videoMedia.originalFilename,
      filePath,
      fileSize,
      languages: body.languages ?? [project.primaryLanguage]
    });

    if (results.length === 0) {
      return NextResponse.json({ results: [], message: "No subtitles found online" });
    }

    // Auto-download the best result
    const best = results[0];
    const subtitleText = await adapter.download(best);

    const blob = new Blob([subtitleText], { type: "text/plain" });
    const safeName = (best.metadata?.filename as string) || `subtitle.${best.language}.srt`;
    const file = new File([blob], safeName, { type: "text/plain" });

    const { media, asset } = await saveUploadedSubtitle({
      projectId,
      file,
      language: best.language
    });

    return NextResponse.json({
      results,
      downloaded: {
        provider: best.provider,
        language: best.language,
        confidence: best.confidence,
        media,
        asset
      }
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Subtitle search failed",
        results: []
      },
      { status: 500 }
    );
  }
}
