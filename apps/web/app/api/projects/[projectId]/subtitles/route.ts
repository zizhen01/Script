import { NextResponse } from "next/server";
import {
  getProject,
  listMediaAssets,
  saveUploadedSubtitle
} from "../../../../../lib/server/mock-store";
import { parseSubtitleAsset } from "../../../../../lib/server/subtitle-adapter";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");
  const language = String(formData.get("language") ?? "");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Subtitle file is required" }, { status: 400 });
  }

  const project = getProject(projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const { media, asset } = await saveUploadedSubtitle({
    projectId,
    file,
    language: language || undefined
  });

  const parsed = await parseSubtitleAsset({ projectId, asset, source: "uploaded" });

  return NextResponse.json(
    {
      media,
      asset,
      cueCount: parsed.cues.length,
      evidencePreview: parsed.evidence.slice(0, 3)
    },
    { status: 201 }
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const assets = listMediaAssets(projectId).filter(
    (asset) => asset.kind === "subtitle_track"
  );

  return NextResponse.json({ subtitleAssets: assets });
}
