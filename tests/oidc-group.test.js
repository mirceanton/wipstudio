import { afterEach, describe, expect, test } from "bun:test";
import { getGroupRestrictedUserInfo } from "../lib/auth/oidc-group.ts";
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const profile = { sub: "user-1", email: "test@example.invalid", email_verified: true, name: "Test", groups: ["wipstudio"] };
describe("OIDC group restriction", () => {
  test("accepts only authenticated userinfo with the required group", async () => {
    globalThis.fetch = async (_url, options) => {
      expect(options.headers.Authorization).toBe("Bearer test-token");
      return Response.json(profile);
    };
    expect((await getGroupRestrictedUserInfo("test-token", "https://idp.invalid/userinfo", "wipstudio"))?.id).toBe("user-1");
    expect(await getGroupRestrictedUserInfo("test-token", "https://idp.invalid/userinfo", "other")).toBeNull();
    expect(await getGroupRestrictedUserInfo(undefined, "https://idp.invalid/userinfo", "wipstudio")).toBeNull();
  });
  test("fails closed for missing claims or unavailable userinfo", async () => {
    globalThis.fetch = async () => Response.json({ ...profile, groups: "wipstudio" });
    expect(await getGroupRestrictedUserInfo("token", "https://idp.invalid/userinfo", "wipstudio")).toBeNull();
    globalThis.fetch = async () => new Response("error", { status: 503 });
    expect(await getGroupRestrictedUserInfo("token", "https://idp.invalid/userinfo", "wipstudio")).toBeNull();
  });
});
