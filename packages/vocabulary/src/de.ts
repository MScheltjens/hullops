import type { Vocabulary } from "./vocabulary";

/**
 * The German shipyard terms. Roles name the function, not the person
 * (Projektleitung, Fachkraft), so one word fits everyone in the role.
 */
export const de = {
  role: {
    PROJECT_LEAD: "Projektleitung",
    TEAM_LEAD: "Vorarbeiter",
    WORKER: "Fachkraft",
    HR: "Personalabteilung",
    ADMIN: "Administrator",
  },
  serviceType: {
    CLEANING: "Reinigung",
    PROTECTION: "Schutz",
  },
  orderStatus: {
    PLANNED: "Geplant",
    IN_PROGRESS: "In Bearbeitung",
    DONE: "Erledigt",
  },
  protectionKind: {
    ENCLOSURE: "Einhausung",
    COVERING: "Abdeckung",
    FLOOR: "Bodenschutz",
    COATING: "Beschichtung",
  },
  material: {
    OSB_STANDARD: "OSB Standard",
    OSB_FIRE_RESISTANT: "OSB schwer entflammbar",
    PROPLEX_3MM: "Proplex 3 mm",
    PROPLEX_HD: "Proplex HD",
    GLASS_FIBER_FABRIC: "Glasfasergewebe (Schweißschutzdecke)",
  },
} as const satisfies Vocabulary;
