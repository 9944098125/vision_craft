/**
 * Strictly checks the user's persisted login timestamps ONLY (never board counts):
 * - Before first login (right after registration): `lastLoginAt === null`
 * - During the very first login: `previousLoginAt === null`
 * - On any 2nd+ login: `previousLoginAt` is non-null -> returns `false` forever.
 */
export function isFirstTimeLogin(user) {
  if (!user) return false;
  if (user.lastLoginAt === null) return true;
  return user.previousLoginAt === null;
}
