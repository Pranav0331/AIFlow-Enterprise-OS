import type { QueryCtx } from "../_generated/server";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return result;
}

/**
 * Generates a short, human-shareable company join code (6–8 characters)
 * that is unique across all tenants.
 */
export async function generateUniqueJoinCode(ctx: QueryCtx): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const length = 6 + Math.floor(Math.random() * 3);
    const candidate = randomCode(length);
    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_join_code", (q) => q.eq("joinCode", candidate))
      .unique();
    if (!existing) return candidate;
  }
  throw new Error("Could not generate a unique join code, please retry");
}
