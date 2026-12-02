import { createHmac, timingSafeEqual } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdir, open, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { isProjectObjectKey } from "./object-key";

export function filesystemEnabled(): boolean {
  const backend = process.env.STORAGE_BACKEND || "s3";
  if (backend !== "s3" && backend !== "filesystem") throw new Error("Invalid STORAGE_BACKEND");
  return backend === "filesystem";
}

export function filesystemPath(key: string): string {
  const project = key.split("/")[0];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(project) || !isProjectObjectKey(project, key)) throw new Error("Invalid storage key");
  const root = process.env.STORAGE_PATH;
  if (!root || !path.isAbsolute(root)) throw new Error("STORAGE_PATH must be an absolute path");
  return path.join(root, key);
}

export async function checkFilesystem(): Promise<void> {
  const root = process.env.STORAGE_PATH;
  if (!root || !path.isAbsolute(root)) throw new Error("STORAGE_PATH must be an absolute path");
  await mkdir(root, { recursive: true });
  await access(root, constants.R_OK | constants.W_OK);
}

export async function filesystemRead(key: string): Promise<Buffer> {
  return readFile(filesystemPath(key));
}

export async function filesystemHeader(key: string, length: number): Promise<Buffer> {
  const handle = await open(filesystemPath(key), "r");
  try { const buffer = Buffer.alloc(length); const { bytesRead } = await handle.read(buffer, 0, length, 0); return buffer.subarray(0, bytesRead); }
  finally { await handle.close(); }
}

export async function filesystemDelete(key: string): Promise<void> {
  try { await unlink(filesystemPath(key)); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}

function secret(): string {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("BETTER_AUTH_SECRET must be at least 32 characters for filesystem uploads");
  return value;
}

export function uploadToken(key: string, userId: string, expiresAt: number): string {
  return createHmac("sha256", secret()).update(JSON.stringify([key, userId, expiresAt])).digest("hex");
}

export function verifyUploadToken(key: string, userId: string, expiresAt: number, token: string): boolean {
  if (!Number.isSafeInteger(expiresAt) || expiresAt < Date.now() || !/^[0-9a-f]{64}$/.test(token)) return false;
  return timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(uploadToken(key, userId, expiresAt), "hex"));
}
