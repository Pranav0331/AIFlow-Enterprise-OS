import { describe, it, expect, vi, afterEach } from "vitest";
import {
  isValidGitHubRepo,
  isValidHttpsWebhookUrl,
  validateRequestAmount,
  sanitizeOptionalText,
  requireNonEmptyText,
  hasAgentConflict,
  truncateErrorMessage,
} from "../convex/lib/validation";
import { fetchWithTimeout } from "../convex/lib/http";
import { randomCode, generateUniqueJoinCode } from "../convex/lib/codes";
import { MockDatabase, createMockCtx } from "./helpers/mockConvex";

describe("convex/lib/validation", () => {
  it("validates GitHub repo slugs strictly", () => {
    expect(isValidGitHubRepo("Pranav0331/AIFlow-Enterprise-OS")).toBe(true);
    expect(isValidGitHubRepo("acme_corp/it.ops")).toBe(true);
    expect(isValidGitHubRepo("  owner/repo  ")).toBe(true);
    expect(isValidGitHubRepo("../etc/passwd")).toBe(false);
    expect(isValidGitHubRepo("owner/..")).toBe(false);
    expect(isValidGitHubRepo("./repo")).toBe(false);
    expect(isValidGitHubRepo("just-a-name")).toBe(false);
    expect(isValidGitHubRepo("a/b/c")).toBe(false);
    expect(isValidGitHubRepo("")).toBe(false);
  });

  it("validates HTTPS webhook URLs only", () => {
    expect(isValidHttpsWebhookUrl("https://hooks.slack.com/services/T/B/X")).toBe(true);
    expect(isValidHttpsWebhookUrl("https://example.com/webhook?a=1")).toBe(true);
    expect(isValidHttpsWebhookUrl("http://insecure.example.com/hook")).toBe(false);
    expect(isValidHttpsWebhookUrl("ftp://example.com/hook")).toBe(false);
    expect(isValidHttpsWebhookUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpsWebhookUrl("not-a-url")).toBe(false);
  });

  it("validates financial request amounts", () => {
    expect(validateRequestAmount(undefined)).toBeUndefined();
    expect(validateRequestAmount(0)).toBe(0);
    expect(validateRequestAmount(123.456)).toBe(123.46);
    expect(() => validateRequestAmount(-1)).toThrow(/non-negative/i);
    expect(() => validateRequestAmount(Number.NaN)).toThrow(/non-negative/i);
    expect(() => validateRequestAmount(Number.POSITIVE_INFINITY)).toThrow(/non-negative/i);
  });

  it("sanitizes optional and required bounded text", () => {
    expect(sanitizeOptionalText(undefined, "Title", 10)).toBeUndefined();
    expect(sanitizeOptionalText("   ", "Title", 10)).toBeUndefined();
    expect(sanitizeOptionalText("  hello  ", "Title", 10)).toBe("hello");
    expect(() => sanitizeOptionalText("12345678901", "Title", 10)).toThrow(/at most 10/i);

    expect(requireNonEmptyText("  Acme  ", "Name", 10)).toBe("Acme");
    expect(() => requireNonEmptyText("   ", "Name", 10)).toThrow(/cannot be empty/i);
    expect(() => requireNonEmptyText("12345678901", "Name", 10)).toThrow(/at most 10/i);
  });

  it("detects conflicts across APPROVE and REJECT/FLAG/REVIEW", () => {
    expect(hasAgentConflict(["APPROVE", "APPROVE"])).toBe(false);
    expect(hasAgentConflict(["REJECT", "FLAG"])).toBe(false);
    expect(hasAgentConflict(["APPROVE", "REJECT"])).toBe(true);
    expect(hasAgentConflict(["APPROVE", "FLAG"])).toBe(true);
    expect(hasAgentConflict(["APPROVE", "REVIEW"])).toBe(true);
    expect(hasAgentConflict([undefined, "APPROVE"])).toBe(false);
  });

  it("truncates error messages safely", () => {
    expect(truncateErrorMessage(new Error("boom"))).toBe("boom");
    expect(truncateErrorMessage("short", 10)).toBe("short");
    expect(truncateErrorMessage("x".repeat(20), 10)).toBe("xxxxxxx...");
    expect(truncateErrorMessage(null)).toBe("Unknown error");
  });
});

describe("convex/lib/http", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("resolves fetch responses with an AbortSignal", async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", mockFetch);

    const res = await fetchWithTimeout("https://example.com", { method: "GET" }, 5000);
    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const init = mockFetch.mock.calls[0][1] as RequestInit;
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("aborts slow requests on timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      })
    );

    await expect(fetchWithTimeout("https://slow.example.com", {}, 15)).rejects.toThrow(/aborted/i);
  });
});

describe("convex/lib/codes", () => {
  it("generates CSPRNG join codes from safe alphabet", () => {
    const code = randomCode(8);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
  });

  it("returns unique join code and retries collisions", async () => {
    const db = new MockDatabase();
    db.seed("tenants", { name: "Existing", joinCode: "AAAAAAAA", createdAt: 1 });
    const ctx = createMockCtx(db);

    const getRandomValuesSpy = vi
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementationOnce((arr) => {
        (arr as Uint8Array)[0] = 2; // length 8
        return arr;
      })
      .mockImplementationOnce((arr) => {
        (arr as Uint8Array).fill(0); // "AAAAAAAA" collision
        return arr;
      })
      .mockImplementationOnce((arr) => {
        (arr as Uint8Array)[0] = 0; // length 6
        return arr;
      })
      .mockImplementationOnce((arr) => {
        (arr as Uint8Array).fill(1); // "BBBBBB" unique
        return arr;
      });

    const code = await generateUniqueJoinCode(ctx as never);
    expect(code).toBe("BBBBBB");
    getRandomValuesSpy.mockRestore();
  });

  it("throws after 10 consecutive collisions", async () => {
    const db = new MockDatabase();
    db.seed("tenants", { name: "Existing", joinCode: "AAAAAA", createdAt: 1 });
    const ctx = createMockCtx(db);

    const spy = vi
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation((arr) => {
        (arr as Uint8Array).fill(0);
        return arr;
      });

    await expect(generateUniqueJoinCode(ctx as never)).rejects.toThrow(/unique join code/i);
    spy.mockRestore();
  });
});
