import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthRequest } from './auth-context';
import {
  ACCEPTS_PERSONAL_ACCESS_TOKEN,
  IS_PUBLIC,
  ROLES,
} from './auth-context';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { SESSION_COOKIE } from './session-cookie';

describe('AuthGuard', () => {
  const worker = { id: 'worker-1', role: 'WORKER' };
  const authService = {
    authenticate: jest.fn(),
    authenticatePersonalAccessToken: jest.fn(),
  };

  // Builds what Nest hands the guard: the request plus the decorators
  // (metadata) on the endpoint being called.
  // A REST call by default (like /mcp); `graphql: true` for a GraphQL
  // operation, where Nest keeps the request in the GraphQL context.
  const run = (
    authorization: string | undefined,
    metadata: Record<string, unknown> = {},
    { cookie, graphql = false }: { cookie?: string; graphql?: boolean } = {},
  ) => {
    const request = { headers: { authorization, cookie } } as AuthRequest;
    const context = {
      getType: () => (graphql ? 'graphql' : 'http'),
      getHandler: () => () => undefined,
      getClass: () => class {},
      // GraphQL resolvers get (root, args, context, info).
      getArgs: () => [undefined, {}, { req: request }, undefined],
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const reflector = {
      getAllAndOverride: (key: string) => metadata[key],
    } as unknown as Reflector;
    const guard = new AuthGuard(
      reflector,
      authService as unknown as AuthService,
    );
    return { result: guard.canActivate(context), request };
  };

  beforeEach(() => jest.resetAllMocks());

  it('lets anyone through to a @Public() endpoint', async () => {
    const { result } = run(undefined, { [IS_PUBLIC]: true });
    await expect(result).resolves.toBe(true);
    expect(authService.authenticate).not.toHaveBeenCalled();
  });

  it('requires a token everywhere else', async () => {
    await expect(run(undefined).result).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token that does not authenticate', async () => {
    authService.authenticate.mockResolvedValue(null);
    await expect(run('Bearer bad-token').result).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(authService.authenticate).toHaveBeenCalledWith('bad-token');
  });

  it('attaches the logged-in user to the request', async () => {
    authService.authenticate.mockResolvedValue(worker);
    const { result, request } = run('Bearer good-token');
    await expect(result).resolves.toBe(true);
    expect(request.user).toBe(worker);
  });

  it('allows a user whose role is listed in @Roles()', async () => {
    authService.authenticate.mockResolvedValue(worker);
    const { result } = run('Bearer good-token', {
      [ROLES]: ['WORKER', 'PROJECT_LEAD'],
    });
    await expect(result).resolves.toBe(true);
  });

  it('forbids a user whose role is not listed', async () => {
    authService.authenticate.mockResolvedValue(worker);
    const { result } = run('Bearer good-token', { [ROLES]: ['PROJECT_LEAD'] });
    await expect(result).rejects.toBeInstanceOf(ForbiddenException);
  });

  describe('personal access tokens', () => {
    const mcpOnly = { [ACCEPTS_PERSONAL_ACCESS_TOKEN]: true };

    it('refuses one on an endpoint that does not accept them (GraphQL)', async () => {
      await expect(run('Bearer hop_secret').result).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      // Refused before any database lookup.
      expect(
        authService.authenticatePersonalAccessToken,
      ).not.toHaveBeenCalled();
      expect(authService.authenticate).not.toHaveBeenCalled();
    });

    it('checks one as a personal access token where accepted (/mcp)', async () => {
      authService.authenticatePersonalAccessToken.mockResolvedValue(worker);
      const { result, request } = run('Bearer hop_secret', mcpOnly);
      await expect(result).resolves.toBe(true);
      expect(authService.authenticatePersonalAccessToken).toHaveBeenCalledWith(
        'hop_secret',
      );
      expect(authService.authenticate).not.toHaveBeenCalled();
      expect(request.user).toBe(worker);
    });

    it('rejects one that does not authenticate', async () => {
      authService.authenticatePersonalAccessToken.mockResolvedValue(null);
      await expect(
        run('Bearer hop_revoked', mcpOnly).result,
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('still accepts a login JWT on /mcp', async () => {
      authService.authenticate.mockResolvedValue(worker);
      await expect(run('Bearer eyJ.jwt', mcpOnly).result).resolves.toBe(true);
      expect(
        authService.authenticatePersonalAccessToken,
      ).not.toHaveBeenCalled();
    });
  });
  // docs/adr/0003-auth-for-browser-clients.md: header first, then the
  // session cookie, and the cookie on GraphQL only.
  describe('session cookie', () => {
    const cookie = `theme=dark; ${SESSION_COOKIE}=eyJ.cookie-jwt`;
    const mcpOnly = { [ACCEPTS_PERSONAL_ACCESS_TOKEN]: true };

    it('accepts the cookie on GraphQL when there is no header', async () => {
      authService.authenticate.mockResolvedValue(worker);
      const { result, request } = run(undefined, {}, { cookie, graphql: true });
      await expect(result).resolves.toBe(true);
      expect(authService.authenticate).toHaveBeenCalledWith('eyJ.cookie-jwt');
      expect(request.user).toBe(worker);
    });

    it('uses only the header when both are sent', async () => {
      authService.authenticate.mockResolvedValue(worker);
      const { result } = run(
        'Bearer eyJ.header-jwt',
        {},
        { cookie, graphql: true },
      );
      await expect(result).resolves.toBe(true);
      expect(authService.authenticate).toHaveBeenCalledTimes(1);
      expect(authService.authenticate).toHaveBeenCalledWith('eyJ.header-jwt');
    });

    it('does not fall back to the cookie when the header is bad', async () => {
      authService.authenticate.mockResolvedValue(null);
      const { result } = run(
        'Bearer eyJ.expired',
        {},
        { cookie, graphql: true },
      );
      await expect(result).rejects.toBeInstanceOf(UnauthorizedException);
      expect(authService.authenticate).toHaveBeenCalledTimes(1);
      expect(authService.authenticate).toHaveBeenCalledWith('eyJ.expired');
    });

    it('ignores the cookie outside GraphQL (/mcp)', async () => {
      authService.authenticate.mockResolvedValue(worker);
      const { result } = run(undefined, mcpOnly, { cookie });
      await expect(result).rejects.toBeInstanceOf(UnauthorizedException);
      expect(authService.authenticate).not.toHaveBeenCalled();
    });

    it('rejects an expired or invalid cookie', async () => {
      authService.authenticate.mockResolvedValue(null);
      const { result } = run(undefined, {}, { cookie, graphql: true });
      await expect(result).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('never checks a cookie as a personal access token', async () => {
      authService.authenticate.mockResolvedValue(null);
      const { result } = run(
        undefined,
        {},
        { cookie: `${SESSION_COOKIE}=hop_secret`, graphql: true },
      );
      await expect(result).rejects.toBeInstanceOf(UnauthorizedException);
      expect(
        authService.authenticatePersonalAccessToken,
      ).not.toHaveBeenCalled();
    });

    it('still applies @Roles() to a cookie session', async () => {
      authService.authenticate.mockResolvedValue(worker);
      const { result } = run(
        undefined,
        { [ROLES]: ['PROJECT_LEAD'] },
        { cookie, graphql: true },
      );
      await expect(result).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
