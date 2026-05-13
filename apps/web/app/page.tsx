import {
  mockCharacters,
  mockEvidence,
  mockProject,
  mockScenes,
  mockStoryBible
} from "../lib/mock-project";
import {
  listEvidence,
  listJobs,
  listMedia,
  listMediaAssets,
  listScenes
} from "../lib/server/mock-store";
import { WorkbenchShell } from "../components/workbench-shell";

export default function Home() {
  const jobs = listJobs(mockProject.id);
  const media = listMedia(mockProject.id);
  const assets = listMediaAssets(mockProject.id);
  const projectEvidence = listEvidence(mockProject.id);
  const generatedScenes = listScenes(mockProject.id);

  return (
    <WorkbenchShell
      initialProject={mockProject}
      initialJobs={jobs}
      initialMedia={media}
      initialAssets={assets}
      initialEvidence={projectEvidence}
      initialGeneratedScenes={generatedScenes}
      fallbackScenes={mockScenes}
      fallbackEvidence={mockEvidence}
      characters={mockCharacters}
      storyBible={mockStoryBible}
    />
  );
}
