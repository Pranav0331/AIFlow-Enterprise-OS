import type { QueryCtx } from "../_generated/server";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates a random join code using Web Crypto CSPRNG instead of Math.random().
 */
export function randomCode(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return result;
}

/**
 * Generates a short, human-shareable company join code (6–8 characters)
 * that is unique across all tenants.
 */
export async function generateUniqueJoinCode(ctx: QueryCtx): Promise<string> {
  const lengthBytes = new Uint8Array(1);
  for (let attempt = 0; attempt < 10; attempt++) {
    crypto.getRandomValues(lengthBytes);
    const length = 6 + (lengthBytes[0] % 3);
    const candidate = randomCode(length);
    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_join_code", (q) => q.eq("joinCode", candidate))
      .unique();
    if (!existing) return candidate;
  }
  throw new Error("Could not generate a unique join code, please retry");
}
