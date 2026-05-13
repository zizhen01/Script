import { NextResponse } from "next/server";
import {
  getProject,
  listEvidence,
  listMediaAssets,
  listMedia,
  saveUploadedMedia
} from "../../../../../lib/server/mock-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({
    media: listMedia(projectId),
    assets: listMediaAssets(projectId),
    evidence: listEvidence(projectId)
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Video file is required" }, { status: 400 });
  }

  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const result = await saveUploadedMedia({ projectId, file });

  return NextResponse.json(result, { status: 201 });
}
