/**
 * Helper to get a user's display name from the users record.
 * Displays user.name directly if present. Never derives name from email.
 */
export function getUserDisplayName(user?: { name?: string; email?: string } | null): string {
  if (user?.name && user.name.trim() !== "") {
    return user.name.trim();
  }
  return "Unnamed";
}
