import type {
  Character,
  Evidence,
  Project,
  Scene,
  StoryBible
} from "@vts/domain";

export const mockProject: Project = {
  id: "project_001",
  title: "The Night Corridor",
  primaryLanguage: "zh-CN",
  status: "ready_for_review",
  durationMs: 612000
};

export const mockScenes: Scene[] = [
  {
    id: "scene_001",
    projectId: mockProject.id,
    screenOrder: 1,
    storyOrder: 1,
    timeStartMs: 0,
    timeEndMs: 186000,
    heading: "INT. HOSPITAL CORRIDOR - NIGHT",
    location: "Hospital corridor",
    timeOfDay: "Night",
    summary:
      "Lin Zhou waits outside the ward and learns his mother has not regained consciousness.",
    temporalRelation: "linear",
    storyTimeLabel: "Present night",
    reviewStatus: "needs_review",
    beats: [
      {
        id: "beat_001",
        sceneId: "scene_001",
        order: 1,
        timeStartMs: 12000,
        timeEndMs: 33000,
        kind: "action",
        text: "Lin Zhou leans against the corridor wall, clutching a folded medical report.",
        speakerCharacterId: "char_lin",
        confidence: 0.82,
        reviewStatus: "generated",
        conflictStatus: "none",
        evidenceIds: ["evidence_visual_001", "evidence_ocr_001"]
      },
      {
        id: "beat_002",
        sceneId: "scene_001",
        order: 2,
        timeStartMs: 41000,
        timeEndMs: 56000,
        kind: "dialogue",
        text: "The doctor wants you inside.",
        speaker: "Nurse",
        speakerCharacterId: "char_nurse",
        confidence: 0.76,
        reviewStatus: "needs_review",
        conflictStatus: "conflict",
        evidenceIds: ["evidence_asr_001", "evidence_subtitle_001"]
      },
      {
        id: "beat_003",
        sceneId: "scene_001",
        order: 3,
        timeStartMs: 57000,
        timeEndMs: 69000,
        kind: "dialogue",
        text: "Is she awake?",
        speaker: "Lin Zhou",
        speakerCharacterId: "char_lin",
        confidence: 0.91,
        reviewStatus: "generated",
        conflictStatus: "none",
        evidenceIds: ["evidence_asr_002"]
      }
    ]
  },
  {
    id: "scene_002",
    projectId: mockProject.id,
    screenOrder: 2,
    storyOrder: 2,
    timeStartMs: 186000,
    timeEndMs: 378000,
    heading: "INT. WARD - NIGHT",
    location: "Ward",
    timeOfDay: "Night",
    summary:
      "The family confrontation reveals that the illness is tied to an older secret.",
    temporalRelation: "linear",
    storyTimeLabel: "Present night",
    reviewStatus: "generated",
    beats: [
      {
        id: "beat_004",
        sceneId: "scene_002",
        order: 1,
        timeStartMs: 198000,
        timeEndMs: 230000,
        kind: "action",
        text: "The room is lit by a monitor. A woman lies still while Lin Zhou stops at the foot of the bed.",
        confidence: 0.78,
        reviewStatus: "generated",
        conflictStatus: "none",
        evidenceIds: ["evidence_visual_002"]
      },
      {
        id: "beat_005",
        sceneId: "scene_002",
        order: 2,
        timeStartMs: 244000,
        timeEndMs: 268000,
        kind: "dialogue",
        text: "She kept that letter because she knew you would come back.",
        speaker: "Father",
        speakerCharacterId: "char_father",
        confidence: 0.84,
        reviewStatus: "generated",
        conflictStatus: "none",
        evidenceIds: ["evidence_asr_003"]
      }
    ]
  },
  {
    id: "scene_003",
    projectId: mockProject.id,
    screenOrder: 3,
    storyOrder: 0,
    timeStartMs: 378000,
    timeEndMs: 612000,
    heading: "EXT. SCHOOL GATE - AFTERNOON",
    location: "School gate",
    timeOfDay: "Afternoon",
    summary:
      "A flashback shows Lin Zhou receiving the letter years earlier and refusing to read it.",
    temporalRelation: "flashback",
    storyTimeLabel: "Three years earlier",
    reviewStatus: "needs_review",
    beats: [
      {
        id: "beat_006",
        sceneId: "scene_003",
        order: 1,
        timeStartMs: 389000,
        timeEndMs: 425000,
        kind: "text_on_screen",
        text: "On-screen caption: Three years earlier.",
        confidence: 0.94,
        reviewStatus: "generated",
        conflictStatus: "none",
        evidenceIds: ["evidence_ocr_002"]
      },
      {
        id: "beat_007",
        sceneId: "scene_003",
        order: 2,
        timeStartMs: 432000,
        timeEndMs: 482000,
        kind: "action",
        text: "Younger Lin Zhou takes an envelope, hesitates, and leaves it unopened.",
        speakerCharacterId: "char_lin",
        confidence: 0.72,
        reviewStatus: "needs_review",
        conflictStatus: "none",
        evidenceIds: ["evidence_visual_003"]
      }
    ]
  }
];

export const mockCharacters: Character[] = [
  {
    id: "char_lin",
    projectId: mockProject.id,
    displayName: "Lin Zhou",
    candidateNames: ["Lin Zhou", "A-Zhou"],
    aliases: ["Younger Lin Zhou"],
    description: "A son returning to the hospital after avoiding his family.",
    storyFunction: "protagonist",
    appearances: 5,
    reviewStatus: "needs_review"
  },
  {
    id: "char_nurse",
    projectId: mockProject.id,
    displayName: "Nurse",
    candidateNames: ["Nurse"],
    aliases: [],
    description: "Hospital staff member who moves Lin Zhou into the ward.",
    storyFunction: "threshold guide",
    appearances: 1,
    reviewStatus: "generated"
  },
  {
    id: "char_father",
    projectId: mockProject.id,
    displayName: "Father",
    candidateNames: ["Father", "Dad"],
    aliases: [],
    description: "Family member carrying the secret behind the letter.",
    storyFunction: "keeper of backstory",
    appearances: 2,
    reviewStatus: "generated"
  }
];

export const mockEvidence: Evidence[] = [
  {
    id: "evidence_visual_001",
    projectId: mockProject.id,
    kind: "visual",
    timeStartMs: 12000,
    timeEndMs: 33000,
    text: "A male character stands alone in a hospital corridor holding a folded paper.",
    confidence: 0.82,
    provider: "mock-vision"
  },
  {
    id: "evidence_ocr_001",
    projectId: mockProject.id,
    kind: "ocr",
    timeStartMs: 18000,
    timeEndMs: 25000,
    text: "Visible text resembles a medical report header.",
    confidence: 0.68,
    provider: "mock-ocr"
  },
  {
    id: "evidence_asr_001",
    projectId: mockProject.id,
    kind: "asr",
    timeStartMs: 41000,
    timeEndMs: 56000,
    text: "The doctor wants you inside.",
    confidence: 0.76,
    provider: "mock-asr"
  },
  {
    id: "evidence_subtitle_001",
    projectId: mockProject.id,
    kind: "subtitle",
    timeStartMs: 41000,
    timeEndMs: 56000,
    text: "Doctor Chen wants you to go in.",
    confidence: 0.88,
    provider: "embedded-subtitle"
  },
  {
    id: "evidence_asr_002",
    projectId: mockProject.id,
    kind: "asr",
    timeStartMs: 57000,
    timeEndMs: 69000,
    text: "Is she awake?",
    confidence: 0.91,
    provider: "mock-asr"
  },
  {
    id: "evidence_visual_002",
    projectId: mockProject.id,
    kind: "visual",
    timeStartMs: 198000,
    timeEndMs: 230000,
    text: "A dim hospital ward with a patient in bed and a monitor beside her.",
    confidence: 0.78,
    provider: "mock-vision"
  },
  {
    id: "evidence_asr_003",
    projectId: mockProject.id,
    kind: "asr",
    timeStartMs: 244000,
    timeEndMs: 268000,
    text: "She kept that letter because she knew you would come back.",
    confidence: 0.84,
    provider: "mock-asr"
  },
  {
    id: "evidence_ocr_002",
    projectId: mockProject.id,
    kind: "ocr",
    timeStartMs: 389000,
    timeEndMs: 425000,
    text: "Three years earlier.",
    confidence: 0.94,
    provider: "mock-ocr"
  },
  {
    id: "evidence_visual_003",
    projectId: mockProject.id,
    kind: "visual",
    timeStartMs: 432000,
    timeEndMs: 482000,
    text: "A younger version of the protagonist receives an envelope outside a school gate.",
    confidence: 0.72,
    provider: "mock-vision"
  }
];

export const mockStoryBible: StoryBible = {
  id: "story_001",
  projectId: mockProject.id,
  kind: "initial",
  logline:
    "A son returns to a hospital and is forced to confront the family letter he refused years earlier.",
  synopsis:
    "The clip moves from a tense hospital corridor into a family confrontation, then reveals a flashback that reframes the protagonist's guilt.",
  storylines: [
    "Lin Zhou's avoidance collapses when his mother's condition forces him back into the family conflict.",
    "The unopened letter connects the present hospital scene to an unresolved choice from three years earlier."
  ],
  timeline: [
    "Three years earlier: Lin Zhou receives the letter and refuses to open it.",
    "Present night: Lin Zhou waits outside the ward.",
    "Present night: The father reveals the letter mattered more than Lin Zhou understood."
  ],
  themes: ["avoidance", "family duty", "delayed truth"],
  openQuestions: [
    "What was written in the letter?",
    "Why did Lin Zhou leave the family before the hospital scene?"
  ]
};
