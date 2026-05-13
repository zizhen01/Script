import { NextResponse } from "next/server";
import { createProject, listProjects } from "../../../lib/server/mock-store";

export async function GET() {
  return NextResponse.json({ projects: listProjects() });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    title?: string;
    primaryLanguage?: string;
  };

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Project title is required" }, { status: 400 });
  }

  const project = createProject({
    title: body.title.trim(),
    primaryLanguage: body.primaryLanguage?.trim() || "zh-CN"
  });

  return NextResponse.json({ project }, { status: 201 });
}
