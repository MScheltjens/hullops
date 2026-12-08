import { BadRequestException, NotFoundException } from "@nestjs/common";
import { hashPersonalAccessToken } from "../auth/personal-access-token";
import { PrismaService } from "../prisma/prisma.service";
import { ACCESS_TOKEN_LIMITS } from "./access-token-limits";
import { AccessTokensService } from "./access-tokens.service";

describe("AccessTokensService", () => {
  const prisma = {
    personalAccessToken: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const service = new AccessTokensService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.personalAccessToken.count.mockResolvedValue(0);
    prisma.personalAccessToken.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: "pat-1", ...data }),
    );
  });

  describe("listMine", () => {
    it("lists only the user's own tokens, without their hashes", async () => {
      await service.listMine("user-1");
      expect(prisma.personalAccessToken.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: "user-1" },
          omit: { tokenHash: true },
        }),
      );
    });
  });

  describe("create", () => {
    it("returns the token once and stores only its hash", async () => {
      const { token } = await service.create("user-1", "Claude on my laptop");

      const [{ data }] = prisma.personalAccessToken.create.mock.calls[0] as [
        { data: Record<string, unknown> },
      ];
      expect(data).toEqual({
        name: "Claude on my laptop",
        tokenHash: hashPersonalAccessToken(token),
        lastFour: token.slice(-4),
        userId: "user-1",
      });
      expect(Object.values(data)).not.toContain(token);
    });

    it("trims the name", async () => {
      await service.create("user-1", "  Laptop  ");
      expect(prisma.personalAccessToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: "Laptop" }) as unknown,
        }),
      );
    });

    it("refuses a name of only spaces", async () => {
      await expect(service.create("user-1", "   ")).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.personalAccessToken.create).not.toHaveBeenCalled();
    });

    it(`refuses an eleventh token (max ${ACCESS_TOKEN_LIMITS.perUser})`, async () => {
      prisma.personalAccessToken.count.mockResolvedValue(
        ACCESS_TOKEN_LIMITS.perUser,
      );
      await expect(service.create("user-1", "One more")).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.personalAccessToken.create).not.toHaveBeenCalled();
    });
  });

  describe("revoke", () => {
    it("deletes the token only if it is the user's own", async () => {
      prisma.personalAccessToken.deleteMany.mockResolvedValue({ count: 1 });
      await expect(service.revoke("user-1", "pat-1")).resolves.toBe("pat-1");
      expect(prisma.personalAccessToken.deleteMany).toHaveBeenCalledWith({
        where: { id: "pat-1", userId: "user-1" },
      });
    });

    it("says not found for someone else's token or an unknown id", async () => {
      prisma.personalAccessToken.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.revoke("user-1", "pat-2")).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
