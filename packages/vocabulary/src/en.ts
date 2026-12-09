import type { Vocabulary } from "./vocabulary";

export const en = {
  role: {
    PROJECT_LEAD: "Project lead",
    TEAM_LEAD: "Team lead",
    WORKER: "Worker",
    HR: "Human resources",
    ADMIN: "Administrator",
  },
  serviceType: {
    CLEANING: "Cleaning",
    PROTECTION: "Protection",
  },
  orderStatus: {
    PLANNED: "Planned",
    IN_PROGRESS: "In progress",
    DONE: "Done",
  },
  protectionKind: {
    ENCLOSURE: "Enclosure",
    COVERING: "Covering",
    FLOOR: "Floor protection",
    COATING: "Coating",
  },
  material: {
    OSB_STANDARD: "OSB standard",
    OSB_FIRE_RESISTANT: "OSB fire-resistant",
    PROPLEX_3MM: "Proplex 3 mm",
    PROPLEX_HD: "Proplex HD",
    GLASS_FIBER_FABRIC:
      "Glass fiber fabric (fire and welding spark protection)",
  },
} as const satisfies Vocabulary;
