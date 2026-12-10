import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import {
  OrderStatus,
  ProtectionKind,
  ProtectionMaterial,
  ServiceType,
} from "../graphql/enums";
import { isOverdue } from "../orders/order-rules";
import {
  ORDER_INCLUDE,
  type OrderWithRelations,
} from "../orders/orders.service";

/**
 * What the MCP tools show an assistant: one zod schema per shape (the
 * tools' outputSchema) and a function that builds it from what the services
 * load.
 *
 * - Codes, not labels (`IN_PROGRESS`, not "In Arbeit"): the assistant
 *   answers in the user's language and translates them itself.
 * - Dates as ISO strings, so the JSON is plain data.
 * - People by id and name only. Never an email (see UsersResolver.email) or
 *   anything from the login.
 */

const person = z.object({ id: z.string(), name: z.string() });
type Person = z.infer<typeof person>;

/**
 * The views take only the fields they read, not Prisma's payload types: a
 * view can't leak a field it never receives, and PrismaService's results
 * (which omit passwordHash) fit without a cast.
 */
interface Named {
  id: string;
  name: string;
}

function toPerson(user: Named): Person {
  return { id: user.id, name: user.name };
}

// ── Orders ─────────────────────────────────────────────────────────────

/** What list_orders loads per order: enough for a row, not the history. */
export const ORDER_LIST_INCLUDE = {
  vessel: true,
  assignments: ORDER_INCLUDE.assignments,
} satisfies Prisma.OrderInclude;

export type OrderForList = Prisma.OrderGetPayload<{
  include: typeof ORDER_LIST_INCLUDE;
}>;

export const orderSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(OrderStatus),
  serviceType: z.enum(ServiceType),
  overdue: z.boolean().describe("Due date passed and not DONE"),
  startDate: z.string(),
  dueDate: z.string(),
  shipyard: z.string(),
  berth: z.string().nullable(),
  vessel: person,
  team: z.array(person),
});

export function toOrderSummary(
  order: OrderForList,
  now: Date,
): z.infer<typeof orderSummarySchema> {
  return {
    id: order.id,
    title: order.title,
    status: order.status,
    serviceType: order.serviceType,
    overdue: isOverdue(order, now),
    startDate: order.startDate.toISOString(),
    dueDate: order.dueDate.toISOString(),
    shipyard: order.shipyard,
    berth: order.berth,
    vessel: toPerson(order.vessel),
    team: order.assignments.map((assignment) => toPerson(assignment.user)),
  };
}

export const orderDetailSchema = orderSummarySchema.extend({
  description: z.string().nullable(),
  areaSqm: z.number().nullable(),
  createdBy: person,
  cleaning: z.object({ method: z.string(), surface: z.string() }).nullable(),
  protection: z
    .object({
      kind: z.enum(ProtectionKind),
      protectedItem: z.string().nullable(),
      materials: z.array(z.enum(ProtectionMaterial)),
      coatingProduct: z.string().nullable(),
      layers: z.number().nullable(),
      targetThicknessUm: z.number().nullable(),
    })
    .nullable(),
  history: z.array(
    z.object({
      status: z.enum(OrderStatus),
      note: z.string().nullable(),
      author: person,
      createdAt: z.string(),
      photoCount: z
        .number()
        .describe("Photos are in the app; their links expire, so not here"),
    }),
  ),
  comments: z.array(
    z.object({
      text: z.string(),
      source: z
        .string()
        .nullable()
        .describe("Where it came from, e.g. a shipyard contact"),
      author: person,
      createdAt: z.string(),
    }),
  ),
});

export function toOrderDetail(
  order: OrderWithRelations,
  now: Date,
): z.infer<typeof orderDetailSchema> {
  const protection = order.protectionDetails;
  return {
    ...toOrderSummary(order, now),
    description: order.description,
    areaSqm: order.areaSqm,
    createdBy: toPerson(order.createdBy),
    cleaning: order.cleaningDetails
      ? {
          method: order.cleaningDetails.method,
          surface: order.cleaningDetails.surface,
        }
      : null,
    protection: protection
      ? {
          kind: protection.kind,
          protectedItem: protection.protectedItem,
          materials: protection.materials,
          coatingProduct: protection.coatingProduct,
          layers: protection.layers,
          targetThicknessUm: protection.targetThicknessUm,
        }
      : null,
    history: order.statusUpdates.map((update) => ({
      status: update.status,
      note: update.note,
      author: toPerson(update.author),
      createdAt: update.createdAt.toISOString(),
      photoCount: update.photos.length,
    })),
    comments: order.comments.map((comment) => ({
      text: comment.text,
      source: comment.source,
      author: toPerson(comment.author),
      createdAt: comment.createdAt.toISOString(),
    })),
  };
}

// ── Vessels ────────────────────────────────────────────────────────────

export const vesselSchema = z.object({
  id: z.string(),
  name: z.string(),
  imoNumber: z.string().nullable(),
  vesselType: z.string().nullable(),
  lengthM: z.number().nullable(),
  teamLead: person.nullable(),
});

export function toVessel(vessel: {
  id: string;
  name: string;
  imoNumber: string | null;
  vesselType: string | null;
  lengthM: number | null;
  teamLead: Named | null;
}): z.infer<typeof vesselSchema> {
  return {
    id: vessel.id,
    name: vessel.name,
    imoNumber: vessel.imoNumber,
    vesselType: vessel.vesselType,
    lengthM: vessel.lengthM,
    teamLead: vessel.teamLead ? toPerson(vessel.teamLead) : null,
  };
}

// ── Weekly planning ────────────────────────────────────────────────────

export const vesselWeekSchema = z.object({
  vessel: person,
  request: z
    .object({
      workersNeeded: z.number().describe("Total, including those by name"),
      workersActual: z
        .number()
        .nullable()
        .describe("Filled in afterwards, for invoicing"),
      requestedByName: z.array(person),
      note: z.string().nullable(),
      enteredBy: person,
    })
    .nullable()
    .describe("What the vessel's team lead asked for; null if nothing yet"),
  crew: z
    .array(person)
    .describe("Who the project lead planned on this vessel this week"),
});

/**
 * One entry per vessel that has a request or a crew that week, by vessel
 * name, combining what the team lead asked for with what was planned.
 */
export function toVesselWeeks(
  requests: readonly {
    vessel: Named;
    workersNeeded: number;
    workersActual: number | null;
    note: string | null;
    enteredBy: Named;
    requestedWorkers: readonly { user: Named }[];
  }[],
  crew: readonly { vessel: Named; user: Named }[],
): z.infer<typeof vesselWeekSchema>[] {
  const weeks = new Map<string, z.infer<typeof vesselWeekSchema>>();
  const weekOf = (vessel: Named) => {
    let week = weeks.get(vessel.id);
    if (!week) {
      week = { vessel: toPerson(vessel), request: null, crew: [] };
      weeks.set(vessel.id, week);
    }
    return week;
  };

  for (const request of requests) {
    weekOf(request.vessel).request = {
      workersNeeded: request.workersNeeded,
      workersActual: request.workersActual,
      requestedByName: request.requestedWorkers.map((worker) =>
        toPerson(worker.user),
      ),
      note: request.note,
      enteredBy: toPerson(request.enteredBy),
    };
  }
  for (const assignment of crew) {
    weekOf(assignment.vessel).crew.push(toPerson(assignment.user));
  }

  return [...weeks.values()].sort((a, b) =>
    a.vessel.name.localeCompare(b.vessel.name),
  );
}
