import type {
  Locale,
  OrderStatus,
  ProtectionKind,
  ProtectionMaterial,
  Role,
  ServiceType,
} from "../src/generated/prisma/client";
import { addWeeks } from "../src/common/week";
import { yardDateOf, yardWeekStart } from "../src/common/yard-time";

/**
 * Demo data for local development and demos. It's plain data so a unit test
 * (seed-data.spec.ts) can check it follows the domain rules; seed.ts writes
 * it to the database.
 *
 * All names, vessels and IMO numbers are fictional. Every seeded user can log
 * in with SEED_PASSWORD.
 */
export const SEED_PASSWORD = "hullops-dev";

export interface SeedUser {
  email: string;
  name: string;
  role: Role;
  serviceTypes: ServiceType[];
  locale: Locale;
}

export interface SeedVessel {
  id: string;
  name: string;
  imoNumber: string | null;
  vesselType: string;
  lengthM: number | null;
  /** The team lead responsible for the vessel on the yard. */
  teamLeadEmail?: string;
}

export interface SeedStatusUpdate {
  status: OrderStatus;
  note: string | null;
  authorEmail: string;
  at: Date;
}

interface SeedOrderBase {
  id: string;
  title: string;
  description: string | null;
  status: OrderStatus;
  shipyard: string;
  berth: string | null;
  areaSqm: number | null;
  startDate: Date;
  dueDate: Date;
  vesselId: string;
  createdByEmail: string;
  teamEmails: string[];
  history: SeedStatusUpdate[];
}

export interface SeedCleaningOrder extends SeedOrderBase {
  serviceType: "CLEANING";
  cleaning: { method: string; surface: string };
}

export interface SeedProtectionOrder extends SeedOrderBase {
  serviceType: "PROTECTION";
  protection: {
    kind: ProtectionKind;
    protectedItem: string | null;
    materials: ProtectionMaterial[];
    coatingProduct?: string;
    layers?: number;
    targetThicknessUm?: number;
  };
}

// A discriminated union: TypeScript only allows cleaning details on cleaning
// orders and protection details on protection orders.
export type SeedOrder = SeedCleaningOrder | SeedProtectionOrder;

/** What a vessel's team lead asked for, for one vessel and one week. */
export interface SeedStaffingRequest {
  vesselId: string;
  /** Weeks from the current week: -1 is last week, 1 is next week. */
  weekOffset: number;
  workersNeeded: number;
  workersActual: number | null;
  note: string | null;
  /** Workers the team lead asked for by name. */
  workerEmails: string[];
  enteredByEmail: string;
}

/** What the project lead decided: these workers on this vessel that week. */
export interface SeedCrewAssignment {
  vesselId: string;
  /** Weeks from the current week, like SeedStaffingRequest. */
  weekOffset: number;
  workerEmails: string[];
}

export interface SeedData {
  users: SeedUser[];
  vessels: SeedVessel[];
  orders: SeedOrder[];
  staffingRequests: SeedStaffingRequest[];
  crewPlan: SeedCrewAssignment[];
}

/**
 * Midnight UTC on the Monday `weekOffset` weeks from the week of `now`, by
 * the yard's clock: the same "this week" the API uses for who sees a vessel.
 */
export function weekStartFor(now: Date, weekOffset: number): Date {
  return addWeeks(yardWeekStart(now), weekOffset);
}

const LENA = "lena.hoffmann@hullops.example";
const JONAS = "jonas.becker@hullops.example";
const MEHMET = "mehmet.yilmaz@hullops.example";
const PIOTR = "piotr.nowak@hullops.example";
const ANNA = "anna.schulz@hullops.example";
const TOM = "tom.dejong@hullops.example";
const SOFIA = "sofia.rossi@hullops.example";
const ADMIN = "admin@hullops.example";
const HEINZ = "heinz.brandt@hullops.example";
const UTE = "ute.lange@hullops.example";
const PETRA = "petra.neumann@hullops.example";

/**
 * Builds the demo data with dates relative to `now`, so orders are in
 * progress, upcoming or overdue whenever you seed.
 */
export function buildSeedData(now: Date): SeedData {
  // Today in the yard's time zone, shifted by whole days. Order dates are
  // stored at 12:00 UTC of their day, like the clients do; 8:00 UTC for
  // status updates.
  const today = yardDateOf(now).getTime();
  const day = (offset: number) =>
    new Date(today + offset * 86_400_000 + 12 * 3_600_000);
  const at8 = (offset: number) =>
    new Date(today + offset * 86_400_000 + 8 * 3_600_000);

  const users: SeedUser[] = [
    {
      email: LENA,
      name: "Lena Hoffmann",
      role: "PROJECT_LEAD",
      serviceTypes: ["CLEANING", "PROTECTION"],
      locale: "DE",
    },
    {
      email: JONAS,
      name: "Jonas Becker",
      role: "PROJECT_LEAD",
      serviceTypes: ["PROTECTION"],
      locale: "DE",
    },
    {
      email: MEHMET,
      name: "Mehmet Yilmaz",
      role: "WORKER",
      serviceTypes: ["CLEANING"],
      locale: "DE",
    },
    {
      email: PIOTR,
      name: "Piotr Nowak",
      role: "WORKER",
      serviceTypes: ["CLEANING", "PROTECTION"],
      locale: "EN",
    },
    {
      email: ANNA,
      name: "Anna Schulz",
      role: "WORKER",
      serviceTypes: ["PROTECTION"],
      locale: "DE",
    },
    {
      email: TOM,
      name: "Tom de Jong",
      role: "WORKER",
      serviceTypes: ["PROTECTION"],
      locale: "EN",
    },
    {
      email: SOFIA,
      name: "Sofia Rossi",
      role: "WORKER",
      serviceTypes: ["CLEANING"],
      locale: "EN",
    },
    {
      // The on-site team leads (voorarbeider): each is responsible for some
      // vessels and asks for workers for their coming weeks.
      email: HEINZ,
      name: "Heinz Brandt",
      role: "TEAM_LEAD",
      serviceTypes: ["CLEANING", "PROTECTION"],
      locale: "DE",
    },
    {
      email: UTE,
      name: "Ute Lange",
      role: "TEAM_LEAD",
      serviceTypes: ["CLEANING", "PROTECTION"],
      locale: "DE",
    },
    {
      // HR hires people and records absence. Manages users (but not admins or
      // other HR) and doesn't see orders.
      email: PETRA,
      name: "Petra Neumann",
      role: "HR",
      serviceTypes: [],
      locale: "DE",
    },
    {
      // The technical administrator: manages users and reads everything, but
      // is on no team and creates no orders. For a demo it shares the public
      // SEED_PASSWORD like everyone else.
      email: ADMIN,
      name: "Admin",
      role: "ADMIN",
      serviceTypes: [],
      locale: "EN",
    },
  ];

  // Two made-up vessels that stand for the kinds of projects on a yard: a
  // yacht in for a refit, and a ferry new build. IMO numbers and lengths are
  // left empty rather than invented.
  const vessels: SeedVessel[] = [
    {
      // A yacht in a dry dock for a refit.
      id: "seed-vessel-sea-breeze",
      name: "Sea Breeze",
      imoNumber: null,
      vesselType: "Yacht (refit)",
      lengthM: null,
      teamLeadEmail: UTE,
    },
    {
      // A ferry new build, delivered as a steel hull and now in the dry dock
      // for the hoisting work and the installation of the pipe and machinery
      // systems.
      id: "seed-vessel-nordlicht",
      name: "Nordlicht",
      imoNumber: null,
      vesselType: "Ferry (new build)",
      lengthM: null,
      teamLeadEmail: HEINZ,
    },
  ];

  const orders: SeedOrder[] = [
    // ---- Sea Breeze: yacht refit
    {
      id: "seed-order-sea-breeze-hull-cleaning",
      title: "Hull cleaning before repainting",
      description:
        "Remove marine growth and loose paint from the underwater hull while the yacht is in the dry dock.",
      serviceType: "CLEANING",
      status: "IN_PROGRESS",
      shipyard: "Hafenwerft Nord",
      berth: "Dry dock 2",
      areaSqm: 900,
      startDate: day(-4),
      dueDate: day(3),
      vesselId: "seed-vessel-sea-breeze",
      createdByEmail: LENA,
      teamEmails: [MEHMET],
      cleaning: { method: "High-pressure water", surface: "Hull" },
      history: [
        { status: "PLANNED", note: null, authorEmail: LENA, at: at8(-9) },
        {
          status: "IN_PROGRESS",
          note: "Started at the stern, port side first.",
          authorEmail: MEHMET,
          at: at8(-4),
        },
      ],
    },
    {
      // Runs at the same time as the hull cleaning above, on the same vessel.
      id: "seed-order-sea-breeze-deck-protection",
      title: "Protect the main deck and corridors during the refit",
      description:
        "Floor protection while trades work on board, so the finished teak and the corridors stay clean and undamaged.",
      serviceType: "PROTECTION",
      status: "IN_PROGRESS",
      shipyard: "Hafenwerft Nord",
      berth: "Dry dock 2",
      areaSqm: 420,
      startDate: day(-4),
      dueDate: day(14),
      vesselId: "seed-vessel-sea-breeze",
      createdByEmail: LENA,
      teamEmails: [ANNA, TOM],
      protection: {
        kind: "FLOOR",
        protectedItem: "Main deck and corridors",
        materials: ["PROPLEX_3MM", "PROPLEX_HD"],
      },
      history: [
        { status: "PLANNED", note: null, authorEmail: LENA, at: at8(-8) },
        {
          status: "IN_PROGRESS",
          note: "Main deck done; corridors on the lower deck next.",
          authorEmail: ANNA,
          at: at8(-3),
        },
      ],
    },
    {
      // No team yet: the project lead still has to staff it.
      id: "seed-order-sea-breeze-spark-protection",
      title: "Cover interior fittings against welding sparks",
      description:
        "Glass fiber fabric over furniture and fittings in the areas where hot work starts next week.",
      serviceType: "PROTECTION",
      status: "PLANNED",
      shipyard: "Hafenwerft Nord",
      berth: "Dry dock 2",
      areaSqm: null,
      startDate: day(3),
      dueDate: day(9),
      vesselId: "seed-vessel-sea-breeze",
      createdByEmail: LENA,
      teamEmails: [],
      protection: {
        kind: "COVERING",
        protectedItem: "Interior furniture and fittings",
        materials: ["GLASS_FIBER_FABRIC"],
      },
      history: [
        { status: "PLANNED", note: null, authorEmail: LENA, at: at8(-1) },
      ],
    },
    {
      id: "seed-order-sea-breeze-aft-deck",
      title: "Clean the aft deck after removing the old covering",
      description: null,
      serviceType: "CLEANING",
      status: "DONE",
      shipyard: "Hafenwerft Nord",
      berth: "Dry dock 2",
      areaSqm: 160,
      startDate: day(-22),
      dueDate: day(-14),
      vesselId: "seed-vessel-sea-breeze",
      createdByEmail: LENA,
      teamEmails: [SOFIA],
      cleaning: { method: "Manual and industrial vacuum", surface: "Aft deck" },
      history: [
        { status: "PLANNED", note: null, authorEmail: LENA, at: at8(-26) },
        {
          status: "IN_PROGRESS",
          note: null,
          authorEmail: SOFIA,
          at: at8(-21),
        },
        {
          status: "DONE",
          note: "Signed off by the owner’s representative.",
          authorEmail: SOFIA,
          at: at8(-15),
        },
      ],
    },

    // ---- Nordlicht: ferry new build in the dry dock
    {
      id: "seed-order-nordlicht-hoisting-protection",
      title: "Protect finished deck areas during the hoisting work",
      description:
        "Heavy components are lifted into the machinery spaces (hoisting work). Protect the finished deck plates and coated surfaces along the lifting route.",
      serviceType: "PROTECTION",
      status: "IN_PROGRESS",
      shipyard: "Elbe Werft",
      berth: "Dry dock 1",
      areaSqm: 300,
      startDate: day(-6),
      dueDate: day(8),
      vesselId: "seed-vessel-nordlicht",
      createdByEmail: JONAS,
      teamEmails: [PIOTR],
      protection: {
        kind: "FLOOR",
        protectedItem: "Deck plates along the lifting route",
        materials: ["OSB_STANDARD"],
      },
      history: [
        { status: "PLANNED", note: null, authorEmail: JONAS, at: at8(-10) },
        {
          status: "IN_PROGRESS",
          note: "Boards down from the hatch to the engine room.",
          authorEmail: PIOTR,
          at: at8(-5),
        },
      ],
    },
    {
      id: "seed-order-nordlicht-machinery-enclosure",
      title: "Enclose machinery and pipework during welding",
      description:
        "Fire-resistant enclosures around the installed machinery and pipe runs while the pipe and machinery systems are welded.",
      serviceType: "PROTECTION",
      status: "PLANNED",
      shipyard: "Elbe Werft",
      berth: "Dry dock 1",
      areaSqm: null,
      startDate: day(2),
      dueDate: day(20),
      vesselId: "seed-vessel-nordlicht",
      createdByEmail: JONAS,
      teamEmails: [PIOTR],
      protection: {
        kind: "ENCLOSURE",
        protectedItem: "Installed machinery and pipe runs",
        materials: ["OSB_FIRE_RESISTANT", "GLASS_FIBER_FABRIC"],
      },
      history: [
        { status: "PLANNED", note: null, authorEmail: JONAS, at: at8(-2) },
      ],
    },
    {
      // Overdue: the steel work ran longer than planned.
      id: "seed-order-nordlicht-machinery-cleaning",
      title: "Clean the machinery spaces after the steel work",
      description:
        "Remove welding residue, grinding dust and offcuts from the machinery spaces and tanks before the systems are installed.",
      serviceType: "CLEANING",
      status: "IN_PROGRESS",
      shipyard: "Elbe Werft",
      berth: "Dry dock 1",
      areaSqm: 520,
      startDate: day(-12),
      dueDate: day(-2),
      vesselId: "seed-vessel-nordlicht",
      createdByEmail: JONAS,
      teamEmails: [PIOTR, SOFIA],
      cleaning: {
        method: "Industrial vacuum and manual",
        surface: "Machinery spaces and tanks",
      },
      history: [
        { status: "PLANNED", note: null, authorEmail: JONAS, at: at8(-14) },
        {
          status: "IN_PROGRESS",
          note: "Two tanks still blocked by scaffolding.",
          authorEmail: SOFIA,
          at: at8(-9),
        },
      ],
    },
  ];

  // What the team leads asked for. Nordlicht repeats last week's crew,
  // which is what asking by name is for.
  const staffingRequests: SeedStaffingRequest[] = [
    {
      vesselId: "seed-vessel-nordlicht",
      weekOffset: -1,
      workersNeeded: 8,
      workersActual: 7,
      note: null,
      workerEmails: [PIOTR, SOFIA, MEHMET],
      enteredByEmail: HEINZ,
    },
    {
      vesselId: "seed-vessel-nordlicht",
      weekOffset: 1,
      workersNeeded: 10,
      workersActual: null,
      note: "Same crew as last week, please. Two more for the pipe and machinery installation.",
      workerEmails: [PIOTR, SOFIA, MEHMET],
      enteredByEmail: HEINZ,
    },
    {
      vesselId: "seed-vessel-sea-breeze",
      weekOffset: -1,
      workersNeeded: 4,
      workersActual: 4,
      note: null,
      workerEmails: [ANNA, TOM],
      enteredByEmail: UTE,
    },
    {
      vesselId: "seed-vessel-sea-breeze",
      weekOffset: 1,
      workersNeeded: 5,
      workersActual: null,
      note: "Interior protection before the joiners start.",
      workerEmails: [ANNA, TOM],
      enteredByEmail: UTE,
    },
  ];

  // What the project lead decided. This week Mehmet is moved to Sea Breeze
  // for the hull cleaning, although Nordlicht asked for him; next week
  // follows the requests. Workers see the vessels they're planned on.
  const crewPlan: SeedCrewAssignment[] = [
    {
      vesselId: "seed-vessel-sea-breeze",
      weekOffset: 0,
      workerEmails: [MEHMET, ANNA, TOM],
    },
    {
      vesselId: "seed-vessel-nordlicht",
      weekOffset: 0,
      workerEmails: [PIOTR, SOFIA],
    },
    {
      vesselId: "seed-vessel-nordlicht",
      weekOffset: 1,
      workerEmails: [PIOTR, SOFIA, MEHMET],
    },
    {
      vesselId: "seed-vessel-sea-breeze",
      weekOffset: 1,
      workerEmails: [ANNA, TOM],
    },
  ];

  return { users, vessels, orders, staffingRequests, crewPlan };
}
