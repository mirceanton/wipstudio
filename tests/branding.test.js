import { afterEach, describe, expect, test } from "bun:test";
import {
  DEFAULT_APP_LOGO,
  DEFAULT_APP_NAME,
  getBranding,
} from "../lib/branding.ts";

const originalName = process.env.APP_NAME;
const originalLogo = process.env.APP_LOGO_URL;
afterEach(() => {
  if (originalName === undefined) delete process.env.APP_NAME;
  else process.env.APP_NAME = originalName;
  if (originalLogo === undefined) delete process.env.APP_LOGO_URL;
  else process.env.APP_LOGO_URL = originalLogo;
});

describe("runtime branding", () => {
  test("uses defaults and trims configured values", () => {
    delete process.env.APP_NAME;
    delete process.env.APP_LOGO_URL;
    expect(getBranding()).toEqual({
      name: DEFAULT_APP_NAME,
      logoUrl: DEFAULT_APP_LOGO,
    });
    process.env.APP_NAME = "  My Studio  ";
    process.env.APP_LOGO_URL = "  /logo.png  ";
    expect(getBranding()).toEqual({ name: "My Studio", logoUrl: "/logo.png" });
    process.env.APP_NAME = "Changed at runtime";
    process.env.APP_LOGO_URL = "https://example.com/brand.png";
    expect(getBranding()).toEqual({
      name: "Changed at runtime",
      logoUrl: "https://example.com/brand.png",
    });
  });

  test("rejects unsafe and malformed logo URLs", () => {
    for (const candidate of [
      "javascript:alert(1)",
      "data:image/svg+xml,test",
      "//example.com/logo.png",
      "https://user:pass@example.com/logo.png",
      "https://",
      "/\n/evil.example/logo.png",
      "/\\evil.example/logo.png",
    ]) {
      process.env.APP_LOGO_URL = candidate;
      expect(getBranding().logoUrl).toBe(DEFAULT_APP_LOGO);
    }
  });
});
