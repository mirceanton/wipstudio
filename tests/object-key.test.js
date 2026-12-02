import { describe, expect, test } from "bun:test";
import { isProjectObjectKey } from "../lib/storage/object-key.ts";

describe("project storage key isolation", () => {
  test("accepts a generated track key belonging to the project", () => {
    expect(isProjectObjectKey("project-a", "project-a/tracks/ab_C-12.wav")).toBe(true);
  });
  test("rejects keys from other projects and path traversal", () => {
    for (const key of ["project-b/tracks/file.wav", "project-a/tracks/../secret.wav", "project-a/tracks/file.wav/other", "project-a/tracks/.wav", "project-a/tracks/file.wav\u0000"]) {
      expect(isProjectObjectKey("project-a", key)).toBe(false);
    }
  });
});
