import { describe, it, expect } from "vitest";
import { getUserDisplayName } from "@/lib/userUtils";
import { buildTeamNames } from "@/lib/teamNames";
import {
  isActionableRequestStatus,
  hasAgentConflict,
  REQUEST_STATUS_LABEL,
  REQUEST_TYPE_LABEL,
} from "@/lib/requestUtils";
import { normalizeLanguage, getLanguageDirection, fallbackLng, supportedLngs } from "@/i18n/util";

describe("Frontend Utilities", () => {
  it("getUserDisplayName never derives from email", () => {
    expect(getUserDisplayName({ name: "  Jane Doe  ", email: "j@acme.com" })).toBe("Jane Doe");
    expect(getUserDisplayName({ name: "   ", email: "j@acme.com" })).toBe("Unnamed");
    expect(getUserDisplayName({ email: "j@acme.com" })).toBe("Unnamed");
    expect(getUserDisplayName(null)).toBe("Unnamed");
  });

  it("buildTeamNames maps IDs to display names", () => {
    expect(buildTeamNames(undefined)).toEqual({});
    expect(
      buildTeamNames([
        { _id: "u1", name: "Alice", email: "a@a.com" },
        { _id: "u2", email: "b@a.com" },
      ])
    ).toEqual({ u1: "Alice", u2: "Unnamed" });
  });

  it("requestUtils handles actionable statuses and conflicts", () => {
    expect(isActionableRequestStatus("pending")).toBe(true);
    expect(isActionableRequestStatus("policy_review")).toBe(true);
    expect(isActionableRequestStatus("finance_review")).toBe(true);
    expect(isActionableRequestStatus("manager_review")).toBe(true);
    expect(isActionableRequestStatus("approved")).toBe(false);
    expect(isActionableRequestStatus("rejected")).toBe(false);
    expect(isActionableRequestStatus("completed")).toBe(false);
    expect(REQUEST_STATUS_LABEL.manager_review).toBe("Manager Review");
    expect(REQUEST_TYPE_LABEL.software).toBe("Software");
    expect(hasAgentConflict(["APPROVE", "REVIEW"])).toBe(true);
    expect(hasAgentConflict(["APPROVE", "APPROVE"])).toBe(false);
  });

  it("i18n helpers normalize supported languages and direction", () => {
    expect(fallbackLng).toBe("en");
    expect(supportedLngs).toContain("zh-CN");
    expect(normalizeLanguage("zh-Hans")).toBe("zh-CN");
    expect(normalizeLanguage("en-US")).toBe("en");
    expect(normalizeLanguage("fr")).toBeNull();
    expect(getLanguageDirection("en")).toBe("ltr");
    expect(getLanguageDirection("zh-CN")).toBe("ltr");
    expect(getLanguageDirection("unknown")).toBe("ltr");
  });
});
