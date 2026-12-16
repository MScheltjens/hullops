import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { notActiveWorkerMessages } from "../users/worker-rules";
import { Prisma, type ServiceType } from "../generated/prisma/client";
import type { AuthUser } from "../auth/auth-context";
import { PrismaService } from "../prisma/prisma.service";
import { PHOTO_ORDER } from "./order-selection";
import { addWeeks } from "../common/week";
import { startOfYardDay, yardWeekStart } from "../common/yard-time";
import { visibleVesselsWhere } from "../vessels/vessel-scope";
import {
  AddOrderCommentInput,
  AddStatusUpdateInput,
  CreateOrderInput,
  OrderFilterArgs,
  OrdersArgs,
} from "./order.inputs";
import { buildOrderBy } from "./order-sorting";
import {
  canUpdateOrder,
  canWorkOn,
  isAllowedStatusChange,
  splitOrderPage,
  validateOrderInput,
  validatePhotoKeys,
} from "./order-rules";

/**
 * Everything an Order response can contain, loaded in one query. Loading
 * relations up front (instead of one query per field) avoids the "N+1"
 * problem: a list of 50 orders still costs one round trip, not 50 more for
 * their vessels. At HullOps' scale, loading a few fields a client didn't ask
 * for is cheaper than adding a batching layer such as DataLoader.
 */
export const ORDER_INCLUDE = {
  vessel: true,
  createdBy: true,
  cleaningDetails: true,
  protectionDetails: true,
  // Team sorted by name: members added together share the same assignedAt.
  assignments: { include: { user: true }, orderBy: { user: { name: "asc" } } },
  // Photos always come with the history: one more query for all updates
  // together, not one per update, and the history is only loaded for the
  // detail page anyway.
  statusUpdates: {
    include: { author: true, photos: { orderBy: PHOTO_ORDER } },
    orderBy: { createdAt: "asc" },
  },
  comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_INCLUDE;
}>;

/**
 * An order as the queries load it: the order itself, plus only the relations
 * the query asked for (see order-selection.ts). The resolver fields that read
 * a relation check that it was loaded.
 */
export type LoadedOrder = Prisma.OrderGetPayload<object> &
  Partial<Omit<OrderWithRelations, keyof Prisma.OrderGetPayload<object>>> & {
    _count?: { comments: number };
  };

/** Translates the `orders` query filters into a Prisma `where`. */
export function buildOrdersWhere(
  args: OrderFilterArgs,
  now: Date,
): Prisma.OrderWhereInput {
  const conditions: Prisma.OrderWhereInput[] = [];
  if (args.status) conditions.push({ status: args.status });
  if (args.serviceType) conditions.push({ serviceType: args.serviceType });
  if (args.vesselId) conditions.push({ vesselId: args.vesselId });
  // Same rule as isOverdue() in order-rules.ts, expressed as a query so the
  // database does the filtering.
  const today = startOfYardDay(now);
  if (args.overdue === true) {
    conditions.push({ dueDate: { lt: today }, status: { not: "DONE" } });
  } else if (args.overdue === false) {
    conditions.push({ OR: [{ dueDate: { gte: today } }, { status: "DONE" }] });
  }
  return { AND: conditions };
}

/** The filters, limited to the vessels the user may see. */
function visibleOrdersWhere(
  filters: OrderFilterArgs,
  actor: AuthUser,
  now: Date,
): Prisma.OrderWhereInput {
  return {
    AND: [
      buildOrdersWhere(filters, now),
      { vessel: visibleVesselsWhere(actor, now) },
    ],
  };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Without a sort: open orders first, soonest due date first, so the most
   * urgent ones lead the list. Done orders follow, latest first, because the
   * recent ones are the ones people still look up. With a sort: on the
   * column the client chose (order-sorting.ts). Only orders on vessels the
   * user may see are listed (see vessel-scope.ts).
   */
  async findAll(
    args: OrdersArgs,
    actor: AuthUser,
    now = new Date(),
    include: Prisma.OrderInclude = ORDER_INCLUDE,
  ): Promise<LoadedOrder[]> {
    const { skip, take, sort, ...filters } = args;
    const where = visibleOrdersWhere(filters, actor, now);

    // The include is built from the query at run time, so Prisma can't type
    // the result; LoadedOrder describes it (see there).
    if (sort) {
      const orders = await this.prisma.order.findMany({
        where,
        include,
        orderBy: buildOrderBy(sort),
        skip,
        take,
      });
      return orders as unknown as LoadedOrder[];
    }

    const openWhere = { AND: [where, { status: { not: "DONE" as const } }] };
    const doneWhere = { AND: [where, { status: "DONE" as const }] };

    const openCount = await this.prisma.order.count({ where: openWhere });
    const page = splitOrderPage(skip, take, openCount);

    const [open, done] = await Promise.all([
      this.prisma.order.findMany({
        where: openWhere,
        include,
        // `id` last: orders that share a due date and creation time (one
        // createMany, the seed) would otherwise page in an unstable order.
        orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        ...page.open,
      }),
      this.prisma.order.findMany({
        where: doneWhere,
        include,
        orderBy: [{ dueDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        ...page.done,
      }),
    ]);
    return [...open, ...done] as unknown as LoadedOrder[];
  }

  /**
   * How many orders match the filters, on the vessels the user may see: the
   * same `where` as findAll, so the client can work out the number of pages.
   */
  count(filters: OrderFilterArgs, actor: AuthUser, now = new Date()) {
    return this.prisma.order.count({
      where: visibleOrdersWhere(filters, actor, now),
    });
  }

  /**
   * One order, or null when it doesn't exist or is on a vessel the user may
   * not see. Both look the same, so the answer doesn't reveal that an order
   * exists. findFirst instead of findUnique, because the vessel filter isn't
   * part of a unique key.
   */
  findOne(
    id: string,
    actor: AuthUser,
    now = new Date(),
    include: Prisma.OrderInclude = ORDER_INCLUDE,
  ): Promise<LoadedOrder | null> {
    return this.prisma.order.findFirst({
      where: { id, vessel: visibleVesselsWhere(actor, now) },
      include,
    }) as unknown as Promise<LoadedOrder | null>;
  }

  /** `creator` is the logged-in user. */
  async create(
    input: CreateOrderInput,
    creator: AuthUser,
  ): Promise<OrderWithRelations> {
    const errors = validateOrderInput(input);
    if (errors.length > 0) {
      // An array message is reported as "Validation failed" with the list in
      // extensions.validationErrors (see format-graphql-error.ts).
      throw new BadRequestException(errors);
    }

    // One transaction: the checks and the insert see the same data, and
    // either everything is written or nothing is.
    return this.prisma.$transaction(async (tx) => {
      const vessel = await tx.vessel.findUnique({
        where: { id: input.vesselId },
      });
      if (!vessel) {
        throw new NotFoundException(`Vessel ${input.vesselId} not found`);
      }

      // The resolver already restricts this to project leads; checking here
      // too keeps the rule intact if the service is called from elsewhere.
      if (creator.role !== "PROJECT_LEAD") {
        throw new ForbiddenException("Only project leads can create orders");
      }

      await this.checkTeamMembers(tx, input.teamIds, input.serviceType);

      return tx.order.create({
        data: {
          title: input.title,
          description: input.description,
          serviceType: input.serviceType,
          status: "PLANNED",
          shipyard: input.shipyard,
          berth: input.berth,
          areaSqm: input.areaSqm,
          startDate: input.startDate,
          dueDate: input.dueDate,
          vessel: { connect: { id: vessel.id } },
          createdBy: { connect: { id: creator.id } },
          cleaningDetails: input.cleaning
            ? {
                create: {
                  method: input.cleaning.method,
                  surface: input.cleaning.surface,
                },
              }
            : undefined,
          protectionDetails: input.protection
            ? {
                create: {
                  kind: input.protection.kind,
                  protectedItem: input.protection.protectedItem,
                  materials: input.protection.materials,
                  coatingProduct: input.protection.coatingProduct,
                  layers: input.protection.layers,
                  targetThicknessUm: input.protection.targetThicknessUm,
                },
              }
            : undefined,
          assignments: {
            create: input.teamIds.map((userId) => ({
              user: { connect: { id: userId } },
            })),
          },
          // The history starts with the order being planned.
          statusUpdates: {
            create: {
              status: "PLANNED",
              author: { connect: { id: creator.id } },
            },
          },
        },
        include: ORDER_INCLUDE,
      });
    });
  }

  /**
   * Adds an entry to the order's history: a step forward in the status flow,
   * or the same status with a note and/or photos. Photos are attached by the
   * storage keys requestPhotoUploads handed out (see PhotoUpload in the
   * schema). `author` is the logged-in user.
   */
  async addStatusUpdate(
    input: AddStatusUpdateInput,
    author: AuthUser,
    now = new Date(),
  ): Promise<OrderWithRelations> {
    const photoKeys = input.photoKeys ?? [];
    return this.prisma.$transaction(async (tx) => {
      // Only orders on vessels the author may see, like every other read
      // (vessel-scope.ts); out of sight looks the same as unknown.
      const order = await tx.order.findFirst({
        where: { id: input.orderId, vessel: visibleVesselsWhere(author, now) },
        include: { assignments: true, vessel: true },
      });
      if (!order) {
        throw new NotFoundException(`Order ${input.orderId} not found`);
      }

      if (!canUpdateOrder(author, order)) {
        throw new ForbiddenException(
          "Only the order’s team, project leads and the vessel’s team lead can update it",
        );
      }

      // Everything below is the content of the update, so it's collected
      // and reported at once.
      const errors: string[] = [];
      if (!isAllowedStatusChange(order.status, input.status)) {
        errors.push(
          `Cannot change status from ${order.status} to ${input.status}`,
        );
      }
      const statusChanges = input.status !== order.status;
      // A photo says what was done as well as a note does, and saves typing.
      if (!statusChanges && !input.note?.trim() && photoKeys.length === 0) {
        errors.push("An update that keeps the status needs a note or photos");
      }

      const uploads =
        photoKeys.length > 0
          ? await tx.photoUpload.findMany({
              where: {
                storageKey: { in: photoKeys },
                userId: author.id,
                orderId: order.id,
              },
            })
          : [];
      errors.push(
        ...validatePhotoKeys(
          photoKeys,
          uploads.map((upload) => upload.storageKey),
        ),
      );
      if (errors.length > 0) throw new BadRequestException(errors);

      // Write the status first, and only if nobody changed it since it was
      // read: READ COMMITTED doesn't stop a concurrent update, and without
      // this guard the later writer could move the order backwards. The row
      // lock makes a second writer wait, then see count 0. (An update that
      // keeps the status always passes; the photos are guarded below.)
      const { count } = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: { status: input.status },
      });
      if (count === 0) {
        throw new ConflictException(
          "The order’s status changed in the meantime; reload and try again",
        );
      }

      // Each key can be attached once: after this it's a Photo, not an upload.
      // Consume the uploads before the Photos are inserted: the delete locks
      // the rows, so a double submit of the same keys (a double tap, two tabs)
      // waits here and then finds nothing left, instead of failing later on
      // the unique Photo.storageKey with a 500.
      if (uploads.length > 0) {
        const consumed = await tx.photoUpload.deleteMany({
          where: {
            storageKey: { in: uploads.map((upload) => upload.storageKey) },
          },
        });
        if (consumed.count !== uploads.length) {
          throw new ConflictException(
            "These photos were already attached; reload and try again",
          );
        }
      }

      await tx.statusUpdate.create({
        data: {
          status: input.status,
          note: input.note?.trim() || null,
          order: { connect: { id: order.id } },
          author: { connect: { id: author.id } },
          photos: {
            create: uploads.map(({ storageKey, mimeType }) => ({
              storageKey,
              mimeType,
            })),
          },
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: ORDER_INCLUDE,
      });
    });
  }

  /**
   * Adds a comment: information the project lead passes on, which the app
   * has no field for. Anyone can read it; the resolver limits writing to
   * project leads, and it's checked here too like in `create`.
   */
  async addComment(
    input: AddOrderCommentInput,
    author: AuthUser,
  ): Promise<OrderWithRelations> {
    if (author.role !== "PROJECT_LEAD") {
      throw new ForbiddenException("Only project leads can add comments");
    }
    // @IsNotEmpty accepts "   ", so check for a blank text here.
    const text = input.text.trim();
    if (!text) {
      throw new BadRequestException("A comment cannot be empty");
    }

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: input.orderId } });
      if (!order) {
        throw new NotFoundException(`Order ${input.orderId} not found`);
      }
      await tx.orderComment.create({
        data: {
          text,
          source: input.source?.trim() || null,
          order: { connect: { id: order.id } },
          author: { connect: { id: author.id } },
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: ORDER_INCLUDE,
      });
    });
  }

  /**
   * Adds someone to the team. Adding a current member changes nothing.
   *
   * A team lead hands out the work on his own vessels, but only to the
   * workers the project lead planned there for this week or next week. A
   * project lead can add anyone, e.g. while creating the order before the
   * week is planned.
   */
  async assignTeamMember(
    orderId: string,
    userId: string,
    actor: AuthUser,
    now = new Date(),
  ): Promise<OrderWithRelations> {
    return this.prisma.$transaction(async (tx) => {
      const order = await this.findOrderForTeamChange(tx, orderId, actor, now);
      await this.checkTeamMembers(tx, [userId], order.serviceType);
      if (actor.role === "TEAM_LEAD") {
        const thisWeek = yardWeekStart(now);
        const planned = await tx.crewAssignment.findFirst({
          where: {
            userId,
            vesselId: order.vesselId,
            weekStart: { in: [thisWeek, addWeeks(thisWeek, 1)] },
          },
        });
        if (!planned) {
          throw new BadRequestException(
            "This worker is not planned on this vessel this week or next week",
          );
        }
      }
      await tx.orderAssignment.upsert({
        where: { orderId_userId: { orderId, userId } },
        create: { orderId, userId },
        update: {},
      });
      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: ORDER_INCLUDE,
      });
    });
  }

  /** Removes someone from the team. Removing a non-member changes nothing. */
  async removeTeamMember(
    orderId: string,
    userId: string,
    actor: AuthUser,
    now = new Date(),
  ): Promise<OrderWithRelations> {
    return this.prisma.$transaction(async (tx) => {
      await this.findOrderForTeamChange(tx, orderId, actor, now);
      await tx.orderAssignment.deleteMany({ where: { orderId, userId } });
      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: ORDER_INCLUDE,
      });
    });
  }

  /**
   * Loads an order whose team the actor wants to change. Only project leads
   * and team leads may (the resolver lets only these two in; this checks
   * again, and keeps the rule intact if the service is called from
   * elsewhere). The order is loaded through `visibleVesselsWhere` like every
   * other read, so a team lead gets his own vessels' orders only: another
   * lead's order looks the same as a missing one (NOT_FOUND), and the answer
   * doesn't reveal that it exists. FORBIDDEN is for the role, which says
   * nothing about the order.
   */
  private async findOrderForTeamChange(
    tx: Prisma.TransactionClient,
    orderId: string,
    actor: AuthUser,
    now: Date,
  ) {
    if (actor.role !== "PROJECT_LEAD" && actor.role !== "TEAM_LEAD") {
      throw new ForbiddenException(
        "Only project leads and team leads can change the team",
      );
    }
    const order = await tx.order.findFirst({
      where: { id: orderId, vessel: visibleVesselsWhere(actor, now) },
      include: { vessel: true },
    });
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }
    return order;
  }

  /** Every team member must exist and work in the order's service area. */
  private async checkTeamMembers(
    tx: Prisma.TransactionClient,
    userIds: string[],
    serviceType: ServiceType,
  ): Promise<void> {
    if (userIds.length === 0) return;
    const users = await tx.user.findMany({ where: { id: { in: userIds } } });

    const missing = userIds.filter((id) => !users.some((u) => u.id === id));
    if (missing.length > 0) {
      throw new NotFoundException(`User(s) not found: ${missing.join(", ")}`);
    }
    // Same rule as the staffing request and the crew plan.
    const ineligible = notActiveWorkerMessages(users);
    if (ineligible.length > 0) throw new BadRequestException(ineligible);
    const unqualified = users.filter((user) => !canWorkOn(user, serviceType));
    if (unqualified.length > 0) {
      throw new BadRequestException(
        unqualified.map(
          (user) =>
            `${user.name} does not work in ${serviceType.toLowerCase()}`,
        ),
      );
    }
  }
}
