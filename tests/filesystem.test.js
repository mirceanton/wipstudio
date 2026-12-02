import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { describe, expect, test } from "bun:test";
import { filesystemPath, filesystemRead, uploadToken, verifyUploadToken } from "../lib/storage/filesystem.ts";

process.env.STORAGE_PATH = "/tmp/wipstudio-storage-test";
process.env.BETTER_AUTH_SECRET = "012345678901234567890123456789ab";

describe("filesystem storage", () => {
  const key = "12345678-1234-4234-8234-123456789abc/tracks/track.wav";
  test("rejects keys outside their project track directory", () => {
    expect(filesystemPath(key)).toBe("/tmp/wipstudio-storage-test/12345678-1234-4234-8234-123456789abc/tracks/track.wav");
    expect(() => filesystemPath("12345678-1234-4234-8234-123456789abc/tracks/../../secret.wav")).toThrow();
    expect(() => filesystemPath("../tracks/file.wav")).toThrow();
  });
  test("does not buffer a file exceeding the waveform limit", async () => {
    const file = filesystemPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "0123456789");
    try {
      expect((await filesystemRead(key, 10)).toString()).toBe("0123456789");
      await expect(filesystemRead(key, 9)).rejects.toThrow("waveform input limit");
    } finally { await rm(process.env.STORAGE_PATH, { recursive: true, force: true }); }
  });
  test("binds upload tokens to user, key, and expiry", () => {
    const expires = Date.now() + 10000;
    const token = uploadToken(key, "alice", expires);
    expect(verifyUploadToken(key, "alice", expires, token)).toBe(true);
    expect(verifyUploadToken(key, "bob", expires, token)).toBe(false);
    expect(verifyUploadToken("12345678-1234-4234-8234-123456789abc/tracks/other.wav", "alice", expires, token)).toBe(false);
    expect(verifyUploadToken(key, "alice", Date.now() - 1, token)).toBe(false);
  });
});
