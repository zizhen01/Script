import { NextResponse } from "next/server";
import { getProject, listEvidence } from "../../../../../lib/server/mock-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const project = getProject(projectId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ evidence: listEvidence(projectId) });
}
