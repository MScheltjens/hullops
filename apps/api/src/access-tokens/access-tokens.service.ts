import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { generatePersonalAccessToken } from '../auth/personal-access-token';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Enough for every device and assistant a person realistically uses, and a
 * ceiling on the rows one account can create.
 */
export const MAX_TOKENS_PER_USER = 10;

/**
 * Creates, lists and revokes a user's own personal access tokens. Every
 * method is scoped to one user: nobody, not even an admin, sees or revokes
 * someone else's tokens. To cut a person off, deactivate them.
 */
@Injectable()
export class AccessTokensService {
  constructor(private readonly prisma: PrismaService) {}

  listMine(userId: string) {
    return this.prisma.personalAccessToken.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      // tokenHash stays in the database; the list has no use for it.
      omit: { tokenHash: true },
    });
  }

  /** Returns the token itself once; afterwards only its hash exists. */
  async create(userId: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new BadRequestException('Give the token a name');
    }
    const count = await this.prisma.personalAccessToken.count({
      where: { userId },
    });
    if (count >= MAX_TOKENS_PER_USER) {
      throw new BadRequestException(
        `You can have at most ${MAX_TOKENS_PER_USER} tokens; revoke one first`,
      );
    }

    const { token, tokenHash, lastFour } = generatePersonalAccessToken();
    const accessToken = await this.prisma.personalAccessToken.create({
      data: { name: trimmed, tokenHash, lastFour, userId },
      omit: { tokenHash: true },
    });
    return { token, accessToken };
  }

  /**
   * Deletes the token, so the next request with it gets a 401. Someone
   * else's token gets the same answer as one that doesn't exist, so ids
   * can't be probed.
   */
  async revoke(userId: string, id: string): Promise<string> {
    const { count } = await this.prisma.personalAccessToken.deleteMany({
      where: { id, userId },
    });
    if (count === 0) {
      throw new NotFoundException(`Access token ${id} not found`);
    }
    return id;
  }
}
