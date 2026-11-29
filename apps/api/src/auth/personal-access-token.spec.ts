import {
  generatePersonalAccessToken,
  hashPersonalAccessToken,
  isPersonalAccessToken,
  PERSONAL_ACCESS_TOKEN_PREFIX,
} from './personal-access-token';
describe('generatePersonalAccessToken', () => {
  it('starts with the prefix, so the guard can tell it from a JWT', () => {
    const { token } = generatePersonalAccessToken();
    expect(token.startsWith(PERSONAL_ACCESS_TOKEN_PREFIX)).toBe(true);
  });

  it('carries 32 random bytes in base64url after the prefix', () => {
    const { token } = generatePersonalAccessToken();
    const secret = token.slice(PERSONAL_ACCESS_TOKEN_PREFIX.length);
    // 32 bytes are 43 base64url characters (no padding).
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('is different every time', () => {
    const tokens = new Set(
      Array.from({ length: 20 }, () => generatePersonalAccessToken().token),
    );
    expect(tokens.size).toBe(20);
  });

  it('returns the hash and the last four characters to store', () => {
    const { token, tokenHash, lastFour } = generatePersonalAccessToken();
    expect(tokenHash).toBe(hashPersonalAccessToken(token));
    expect(lastFour).toBe(token.slice(-4));
  });
});

describe('hashPersonalAccessToken', () => {
  it('is SHA-256 in hex', () => {
    // echo -n "hop_test" | sha256sum
    expect(hashPersonalAccessToken('hop_test')).toBe(
      '8eaee937969fcdb8c36d3e64fc6c7f06e0569564d342b98d3c91fc93fbf35870',
    );
  });

  it('gives the same hash for the same token', () => {
    expect(hashPersonalAccessToken('hop_abc')).toBe(
      hashPersonalAccessToken('hop_abc'),
    );
  });

  it('never returns the token itself', () => {
    expect(hashPersonalAccessToken('hop_abc')).not.toContain('hop_abc');
  });
});

describe('isPersonalAccessToken', () => {
  it('recognises a generated token', () => {
    expect(isPersonalAccessToken(generatePersonalAccessToken().token)).toBe(
      true,
    );
  });

  it.each([
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.sig'], // a JWT
    [''],
    ['hop'], // the prefix without its underscore
  ])('returns false for %p', (token) => {
    expect(isPersonalAccessToken(token)).toBe(false);
  });
});
