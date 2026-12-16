import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { AuthUser } from "../auth/auth-context";
import { PrismaService } from "../prisma/prisma.service";
import { CreateOrderInput } from "./order.inputs";
import {
  buildOrdersWhere,
  ORDER_INCLUDE,
  OrdersService,
} from "./orders.service";

// A fake database: one jest.fn() per Prisma method the service uses.
const db = {
  order: {
    findMany: jest.fn(),
    count: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  vessel: { findUnique: jest.fn() },
  user: { findMany: jest.fn() },
  crewAssignment: { findFirst: jest.fn() },
  statusUpdate: { create: jest.fn() },
  photoUpload: { findMany: jest.fn(), deleteMany: jest.fn() },
  orderComment: { create: jest.fn() },
  orderAssignment: { upsert: jest.fn(), deleteMany: jest.fn() },
  $transaction: jest.fn(),
};

// The logged-in user, as the resolver passes it to the service.
const makeUser = (
  fields: Pick<AuthUser, "id" | "name" | "role" | "serviceTypes">,
): AuthUser => ({
  ...fields,
  email: `${fields.id}@hullops.example`,
  locale: "EN",
  active: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});
const lead = makeUser({
  id: "lead-1",
  name: "Lena Hoffmann",
  role: "PROJECT_LEAD",
  serviceTypes: ["CLEANING", "PROTECTION"],
});
const cleaner = makeUser({
  id: "worker-1",
  name: "Mehmet Yilmaz",
  role: "WORKER",
  serviceTypes: ["CLEANING"],
});
const protector = makeUser({
  id: "worker-2",
  name: "Anna Schulz",
  role: "WORKER",
  serviceTypes: ["PROTECTION"],
});

const teamLead = makeUser({
  id: "team-lead-1",
  name: "Heinz Brandt",
  role: "TEAM_LEAD",
  serviceTypes: [],
});

const cleaningInput = (
  overrides: Partial<CreateOrderInput> = {},
): CreateOrderInput => ({
  title: "Hull cleaning",
  serviceType: "CLEANING",
  shipyard: "Elbe Werft",
  startDate: new Date("2026-10-05"),
  dueDate: new Date("2026-10-08"),
  vesselId: "vessel-1",
  cleaning: { method: "High-pressure water", surface: "Hull" },
  teamIds: [],
  ...overrides,
});

describe("OrdersService", () => {
  let service: OrdersService;

  beforeEach(async () => {
    jest.clearAllMocks();
    // By default the guarded status write finds its order.
    db.order.updateMany.mockResolvedValue({ count: 1 });
    // The service passes a callback to $transaction; run it with the same
    // fake database, as Prisma would with a transaction client.
    db.$transaction.mockImplementation((callback: (tx: typeof db) => unknown) =>
      callback(db),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [OrdersService, { provide: PrismaService, useValue: db }],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  describe("findAll", () => {
    it("lists open orders first and pages across both groups", async () => {
      // Three open orders: skipping 2 of 4 leaves one open and three done.
      db.order.count.mockResolvedValue(3);
      db.order.findMany
        .mockResolvedValueOnce([{ id: "open" }])
        .mockResolvedValueOnce([{ id: "done" }]);

      const orders = await service.findAll({ skip: 2, take: 4 }, lead);

      expect(orders).toEqual([{ id: "open" }, { id: "done" }]);
      expect(db.order.findMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          include: ORDER_INCLUDE,
          orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          skip: 2,
          take: 1,
        }),
      );
      expect(db.order.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          orderBy: [{ dueDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
          skip: 0,
          take: 3,
        }),
      );
    });

    it("only lists orders on the user's visible vessels", async () => {
      db.order.count.mockResolvedValue(0);
      db.order.findMany.mockResolvedValue([]);
      await service.findAll({ skip: 0, take: 10 }, teamLead);
      const visible = { vessel: { teamLeadId: teamLead.id } };
      // The count decides the paging, so it must be scoped as well.
      expect(db.order.count).toHaveBeenCalledWith({
        where: {
          AND: [{ AND: [expect.anything(), visible] }, expect.anything()],
        },
      });
    });
  });

  describe("findAll with a sort", () => {
    it("is one query on the chosen column, paged as asked", async () => {
      db.order.findMany.mockResolvedValue([{ id: "a" }]);

      const orders = await service.findAll(
        { skip: 20, take: 10, sort: { field: "VESSEL", direction: "DESC" } },
        lead,
      );

      expect(orders).toEqual([{ id: "a" }]);
      expect(db.order.count).not.toHaveBeenCalled();
      expect(db.order.findMany).toHaveBeenCalledTimes(1);
      expect(db.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [
            { vessel: { name: "desc" } },
            { dueDate: "asc" },
            { id: "asc" },
          ],
          skip: 20,
          take: 10,
        }),
      );
    });
  });

  describe("count", () => {
    it("counts only orders on the user's visible vessels", async () => {
      db.order.count.mockResolvedValue(7);

      await expect(
        service.count({ status: "PLANNED" }, teamLead),
      ).resolves.toBe(7);
      expect(db.order.count).toHaveBeenCalledWith({
        where: {
          AND: [
            { AND: [{ status: "PLANNED" }] },
            { vessel: { teamLeadId: teamLead.id } },
          ],
        },
      });
    });
  });

  describe("findOne", () => {
    it("finds the order only on a visible vessel", async () => {
      db.order.findFirst.mockResolvedValue(null);
      expect(await service.findOne("order-1", teamLead)).toBeNull();
      expect(db.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "order-1", vessel: { teamLeadId: teamLead.id } },
        }),
      );
    });
  });

  describe("create", () => {
    beforeEach(() => {
      db.vessel.findUnique.mockResolvedValue({ id: "vessel-1" });
      db.user.findMany.mockResolvedValue([]);
      db.order.create.mockResolvedValue({ id: "order-1" });
    });

    it("creates a planned order with its details, team and first history entry", async () => {
      db.user.findMany.mockResolvedValue([cleaner]);

      await service.create(cleaningInput({ teamIds: [cleaner.id] }), lead);

      const { data } = db.order.create.mock.calls[0][0];
      expect(data).toMatchObject({
        status: "PLANNED",
        vessel: { connect: { id: "vessel-1" } },
        createdBy: { connect: { id: lead.id } },
        cleaningDetails: {
          create: { method: "High-pressure water", surface: "Hull" },
        },
        assignments: { create: [{ user: { connect: { id: cleaner.id } } }] },
        statusUpdates: {
          create: { status: "PLANNED", author: { connect: { id: lead.id } } },
        },
      });
      expect(data.protectionDetails).toBeUndefined();
    });

    it("rejects input that breaks an order rule before touching the database", async () => {
      const input = cleaningInput({ cleaning: undefined });

      await expect(service.create(input, lead)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(db.$transaction).not.toHaveBeenCalled();
    });

    it("rejects an unknown vessel", async () => {
      db.vessel.findUnique.mockResolvedValue(null);
      await expect(
        service.create(cleaningInput(), lead),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("only lets project leads create orders", async () => {
      await expect(
        service.create(cleaningInput(), cleaner),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.order.create).not.toHaveBeenCalled();
    });

    it("rejects an unknown team member", async () => {
      await expect(
        service.create(cleaningInput({ teamIds: ["nobody"] }), lead),
      ).rejects.toThrow("User(s) not found: nobody");
    });

    it.each([
      ["a deactivated worker", { ...cleaner, active: false }],
      ["someone who is not a worker", { ...cleaner, role: "HR" as const }],
    ])("rejects %s as a team member", async (_label, user) => {
      db.user.findMany.mockResolvedValue([user]);

      await expect(
        service.create(cleaningInput({ teamIds: [user.id] }), lead),
      ).rejects.toMatchObject({
        response: { message: ["Mehmet Yilmaz is not an active worker"] },
      });
      expect(db.order.create).not.toHaveBeenCalled();
    });

    it("rejects a team member from another service area", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      const error = await service
        .create(cleaningInput({ teamIds: [protector.id] }), lead)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        message: ["Anna Schulz does not work in cleaning"],
      });
    });
  });

  describe("addStatusUpdate", () => {
    const order = (status: string, teamIds: string[] = [cleaner.id]) => ({
      id: "order-1",
      status,
      assignments: teamIds.map((userId) => ({ userId })),
      vessel: { teamLeadId: null },
    });

    it("moves the order one step forward and records it in the history", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED"));

      await service.addStatusUpdate(
        {
          orderId: "order-1",
          status: "IN_PROGRESS",
          note: "Started on the port side",
        },
        cleaner,
      );

      expect(db.statusUpdate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: "IN_PROGRESS",
          note: "Started on the port side",
        }),
      });
      // Written only if the status is still the one that was read.
      expect(db.order.updateMany).toHaveBeenCalledWith({
        where: { id: "order-1", status: "PLANNED" },
        data: { status: "IN_PROGRESS" },
      });
    });

    it("refuses when someone else changed the status in the meantime", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED"));
      db.order.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.addStatusUpdate(
          { orderId: "order-1", status: "IN_PROGRESS" },
          cleaner,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(db.statusUpdate.create).not.toHaveBeenCalled();
      expect(db.photoUpload.deleteMany).not.toHaveBeenCalled();
    });

    it("stores a trimmed note, and none for a blank one", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED"));

      await service.addStatusUpdate(
        { orderId: "order-1", status: "IN_PROGRESS", note: "   " },
        cleaner,
      );

      expect(db.statusUpdate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ note: null }),
      });
    });

    it("rejects a step that skips or goes back", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED"));

      await expect(
        service.addStatusUpdate(
          {
            orderId: "order-1",
            status: "DONE",
          },
          cleaner,
        ),
      ).rejects.toMatchObject({
        response: { message: ["Cannot change status from PLANNED to DONE"] },
      });
      expect(db.statusUpdate.create).not.toHaveBeenCalled();
    });

    it("accepts a note without a status change", async () => {
      db.order.findFirst.mockResolvedValue(order("IN_PROGRESS"));

      await service.addStatusUpdate(
        {
          orderId: "order-1",
          status: "IN_PROGRESS",
          note: "Half the hull done",
        },
        cleaner,
      );
      expect(db.statusUpdate.create).toHaveBeenCalled();
    });

    it("rejects an update that changes nothing and has no note", async () => {
      db.order.findFirst.mockResolvedValue(order("IN_PROGRESS"));

      await expect(
        service.addStatusUpdate(
          {
            orderId: "order-1",
            status: "IN_PROGRESS",
            note: "   ",
          },
          cleaner,
        ),
      ).rejects.toMatchObject({
        response: {
          message: ["An update that keeps the status needs a note or photos"],
        },
      });
    });

    it("refuses workers who are not on the team", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED", []));

      await expect(
        service.addStatusUpdate(
          {
            orderId: "order-1",
            status: "IN_PROGRESS",
          },
          cleaner,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("allows project leads who are not on the team", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED", []));

      await service.addStatusUpdate(
        {
          orderId: "order-1",
          status: "IN_PROGRESS",
        },
        lead,
      );
      expect(db.order.updateMany).toHaveBeenCalled();
    });

    it("rejects an unknown order", async () => {
      db.order.findFirst.mockResolvedValue(null);
      await expect(
        service.addStatusUpdate(
          {
            orderId: "nope",
            status: "IN_PROGRESS",
          },
          lead,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it("only finds orders on vessels the author may see", async () => {
      db.order.findFirst.mockResolvedValue(null);

      await expect(
        service.addStatusUpdate(
          { orderId: "order-1", status: "IN_PROGRESS", photoKeys: [] },
          cleaner,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(db.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ vessel: expect.anything() }),
        }),
      );
    });

    it("attaches requested photos and uses each upload only once", async () => {
      db.order.findFirst.mockResolvedValue(order("IN_PROGRESS"));
      db.photoUpload.findMany.mockResolvedValue([
        { storageKey: "orders/order-1/a.jpg", mimeType: "image/jpeg" },
      ]);
      db.photoUpload.deleteMany.mockResolvedValue({ count: 1 });

      // Photos alone are enough: no note needed.
      await service.addStatusUpdate(
        {
          orderId: "order-1",
          status: "IN_PROGRESS",
          photoKeys: ["orders/order-1/a.jpg"],
        },
        cleaner,
      );

      // Only this author's uploads for this order count.
      expect(db.photoUpload.findMany).toHaveBeenCalledWith({
        where: {
          storageKey: { in: ["orders/order-1/a.jpg"] },
          userId: cleaner.id,
          orderId: "order-1",
        },
      });
      expect(db.statusUpdate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          photos: {
            create: [
              { storageKey: "orders/order-1/a.jpg", mimeType: "image/jpeg" },
            ],
          },
        }),
      });
      expect(db.photoUpload.deleteMany).toHaveBeenCalledWith({
        where: { storageKey: { in: ["orders/order-1/a.jpg"] } },
      });
    });

    it("refuses when another request already used the same photos", async () => {
      db.order.findFirst.mockResolvedValue(order("IN_PROGRESS"));
      db.photoUpload.findMany.mockResolvedValue([
        { storageKey: "orders/order-1/a.jpg", mimeType: "image/jpeg" },
      ]);
      // The concurrent request deleted the upload first.
      db.photoUpload.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.addStatusUpdate(
          {
            orderId: "order-1",
            status: "IN_PROGRESS",
            photoKeys: ["orders/order-1/a.jpg"],
          },
          cleaner,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(db.statusUpdate.create).not.toHaveBeenCalled();
    });

    it("rejects a key this author did not request, together with other violations", async () => {
      db.order.findFirst.mockResolvedValue(order("PLANNED"));
      // Someone else's key: the lookup for this author finds nothing.
      db.photoUpload.findMany.mockResolvedValue([]);

      const result = service.addStatusUpdate(
        {
          orderId: "order-1",
          status: "DONE",
          photoKeys: ["orders/order-1/someone-else.jpg"],
        },
        cleaner,
      );

      await expect(result).rejects.toBeInstanceOf(BadRequestException);
      await expect(result).rejects.toMatchObject({
        response: {
          message: [
            "Cannot change status from PLANNED to DONE",
            expect.stringContaining("orders/order-1/someone-else.jpg"),
          ],
        },
      });
      expect(db.statusUpdate.create).not.toHaveBeenCalled();
      expect(db.photoUpload.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe("addComment", () => {
    it("stores a trimmed comment with its source and author", async () => {
      db.order.findUnique.mockResolvedValue({ id: "order-1" });

      await service.addComment(
        {
          orderId: "order-1",
          text: "  Crane is booked until 10:00 ",
          source: " Hafenwerft Nord, by mail ",
        },
        lead,
      );

      expect(db.orderComment.create).toHaveBeenCalledWith({
        data: {
          text: "Crane is booked until 10:00",
          source: "Hafenwerft Nord, by mail",
          order: { connect: { id: "order-1" } },
          author: { connect: { id: lead.id } },
        },
      });
    });

    it("stores a blank source as none", async () => {
      db.order.findUnique.mockResolvedValue({ id: "order-1" });

      await service.addComment(
        { orderId: "order-1", text: "Hello", source: "   " },
        lead,
      );

      expect(db.orderComment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ source: null }),
      });
    });

    it("only lets project leads add comments", async () => {
      await expect(
        service.addComment({ orderId: "order-1", text: "Hello" }, cleaner),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.orderComment.create).not.toHaveBeenCalled();
    });

    it("rejects a blank comment", async () => {
      await expect(
        service.addComment({ orderId: "order-1", text: "   " }, lead),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.orderComment.create).not.toHaveBeenCalled();
    });

    it("rejects an unknown order", async () => {
      db.order.findUnique.mockResolvedValue(null);
      await expect(
        service.addComment({ orderId: "nope", text: "Hello" }, lead),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe("team", () => {
    // A Wednesday: "this week" is the Monday two days earlier.
    const NOW = new Date("2026-11-18T10:00:00Z");

    beforeEach(() => {
      db.order.findFirst.mockResolvedValue({
        id: "order-1",
        serviceType: "PROTECTION",
        vesselId: "vessel-1",
        vessel: { id: "vessel-1", teamLeadId: teamLead.id },
      });
    });

    it("adds a qualified member, without duplicating an existing one", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      await service.assignTeamMember("order-1", protector.id, lead);
      // upsert with an empty update: adding an existing member is a no-op.
      expect(db.orderAssignment.upsert).toHaveBeenCalledWith({
        where: { orderId_userId: { orderId: "order-1", userId: protector.id } },
        create: { orderId: "order-1", userId: protector.id },
        update: {},
      });
    });

    it("refuses a deactivated worker", async () => {
      db.user.findMany.mockResolvedValue([{ ...protector, active: false }]);
      await expect(
        service.assignTeamMember("order-1", protector.id, lead),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.orderAssignment.upsert).not.toHaveBeenCalled();
    });

    it("refuses someone from another service area", async () => {
      db.user.findMany.mockResolvedValue([cleaner]);
      await expect(
        service.assignTeamMember("order-1", cleaner.id, lead),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.orderAssignment.upsert).not.toHaveBeenCalled();
    });

    it("takes the week from the yard's clock: Monday 00:30 in Berlin is the new week", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      db.crewAssignment.findFirst.mockResolvedValue({ userId: protector.id });

      // Sunday 23:30 UTC is Monday 00:30 in Berlin (winter time).
      await service.assignTeamMember(
        "order-1",
        protector.id,
        teamLead,
        new Date("2026-11-22T23:30:00Z"),
      );

      expect(db.crewAssignment.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          weekStart: {
            in: [
              new Date("2026-11-23T00:00:00Z"),
              new Date("2026-11-30T00:00:00Z"),
            ],
          },
        }),
      });
    });

    it("lets a team lead add a worker planned on his vessel", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      db.crewAssignment.findFirst.mockResolvedValue({ userId: protector.id });

      await service.assignTeamMember("order-1", protector.id, teamLead, NOW);

      expect(db.crewAssignment.findFirst).toHaveBeenCalledWith({
        where: {
          userId: protector.id,
          vesselId: "vessel-1",
          weekStart: {
            in: [
              new Date("2026-11-16T00:00:00Z"),
              new Date("2026-11-23T00:00:00Z"),
            ],
          },
        },
      });
      expect(db.orderAssignment.upsert).toHaveBeenCalled();
    });

    it("refuses a team lead a worker who is not planned on his vessel", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      db.crewAssignment.findFirst.mockResolvedValue(null);
      await expect(
        service.assignTeamMember("order-1", protector.id, teamLead, NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.orderAssignment.upsert).not.toHaveBeenCalled();
    });

    it("answers NOT_FOUND for an order on another lead's vessel, like an unknown one", async () => {
      // visibleVesselsWhere leaves that vessel out, so nothing is found.
      db.order.findFirst.mockResolvedValue(null);
      await expect(
        service.assignTeamMember("order-1", protector.id, teamLead, NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.removeTeamMember("order-1", protector.id, teamLead, NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(db.orderAssignment.upsert).not.toHaveBeenCalled();
      expect(db.orderAssignment.deleteMany).not.toHaveBeenCalled();
    });

    it("loads the order through the vessels the actor may see", async () => {
      db.user.findMany.mockResolvedValue([protector]);
      db.crewAssignment.findFirst.mockResolvedValue({ userId: protector.id });

      await service.assignTeamMember("order-1", protector.id, teamLead, NOW);

      expect(db.order.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "order-1", vessel: { teamLeadId: teamLead.id } },
        }),
      );
    });

    it("refuses workers", async () => {
      await expect(
        service.removeTeamMember("order-1", protector.id, cleaner),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("removes a member", async () => {
      await service.removeTeamMember("order-1", protector.id, lead);
      expect(db.orderAssignment.deleteMany).toHaveBeenCalledWith({
        where: { orderId: "order-1", userId: protector.id },
      });
    });
  });
});

describe("buildOrdersWhere", () => {
  const now = new Date("2026-10-04T12:00:00Z");
  // Berlin's day begins at 22:00 UTC the evening before (summer time).
  const startOfToday = new Date("2026-10-03T22:00:00Z");

  it("has no conditions without filters", () => {
    expect(buildOrdersWhere({}, now)).toEqual({ AND: [] });
  });

  it("combines filters", () => {
    expect(
      buildOrdersWhere({ status: "PLANNED", serviceType: "CLEANING" }, now),
    ).toEqual({ AND: [{ status: "PLANNED" }, { serviceType: "CLEANING" }] });
  });

  it("finds overdue orders: due date passed and not done", () => {
    expect(buildOrdersWhere({ overdue: true }, now)).toEqual({
      AND: [{ dueDate: { lt: startOfToday }, status: { not: "DONE" } }],
    });
  });

  it("counts the day in Berlin, not in UTC, at 00:30 local time", () => {
    // 22:30 UTC on the 4th is 00:30 on the 5th in Berlin: the 4th has ended.
    const lateNow = new Date("2026-10-04T22:30:00Z");

    expect(buildOrdersWhere({ overdue: true }, lateNow)).toEqual({
      AND: [
        {
          dueDate: { lt: new Date("2026-10-04T22:00:00Z") },
          status: { not: "DONE" },
        },
      ],
    });
  });

  it("finds orders on time: not yet due, or done", () => {
    expect(buildOrdersWhere({ overdue: false }, now)).toEqual({
      AND: [{ OR: [{ dueDate: { gte: startOfToday } }, { status: "DONE" }] }],
    });
  });
});
