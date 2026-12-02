import { describe, expect, test } from "bun:test";
import { safeCallbackPath } from "../lib/auth/safe-callback.ts";

describe("SSO callback destination", () => {
  test("preserves app paths and query parameters", () => {
    expect(safeCallbackPath("/projects/123?v=2#comment")).toBe(
      "/projects/123?v=2#comment"
    );
    expect(safeCallbackPath("/invitations/abc")).toBe("/invitations/abc");
  });
  test("rejects external or malformed destinations", () => {
    for (const value of [
      null,
      "https://example.com",
      "//example.com",
      "/\\example.com",
      "/\n/example.com",
    ]) {
      expect(safeCallbackPath(value)).toBe("/projects");
    }
  });
});
