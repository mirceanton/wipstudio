import { createReadStream, createWriteStream } from "node:fs";
import { link, mkdir, stat, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { checkProjectAccess } from "@/lib/access-control";
import { filesystemEnabled, filesystemPath, verifyUploadToken } from "@/lib/storage/filesystem";
import { isProjectObjectKey } from "@/lib/storage/object-key";

export const runtime = "nodejs";
type Context = { params: Promise<{ projectId: string; filename: string }> };

async function authorize(context: Context) {
  if (!filesystemEnabled()) return null;
  const { projectId, filename } = await context.params;
  const key = `${projectId}/tracks/${filename}`;
  if (!isProjectObjectKey(projectId, key)) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !(await checkProjectAccess(projectId, session.user.id)).hasAccess) return null;
  return { key, userId: session.user.id };
}

export async function PUT(request: NextRequest, context: Context) {
  const authorized = await authorize(context);
  if (!authorized) return new NextResponse(null, { status: 404 });
  const expires = Number(request.nextUrl.searchParams.get("expires"));
  const token = request.nextUrl.searchParams.get("token") || "";
  if (!verifyUploadToken(authorized.key, authorized.userId, expires, token)) return new NextResponse(null, { status: 403 });
  if (!request.body) return new NextResponse(null, { status: 400 });
  const configuredMax = Number(process.env.MAX_UPLOAD_BYTES || 5368709120);
  if (!Number.isSafeInteger(configuredMax) || configuredMax <= 0) throw new Error("Invalid MAX_UPLOAD_BYTES");
  const target = filesystemPath(authorized.key);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.upload`;
  let size = 0;
  const limiter = new Transform({ transform(chunk, _encoding, callback) {
    size += chunk.length;
    callback(size > configuredMax ? new Error("Upload exceeds configured limit") : null, chunk);
  }});
  try {
    await pipeline(Readable.fromWeb(request.body as import("node:stream/web").ReadableStream), limiter, createWriteStream(temporary, { flags: "wx", mode: 0o600 }));
    await link(temporary, target); // Atomic, and never overwrite an existing object.
    return new NextResponse(null, { status: 201 });
  } catch (error) {
    console.error("Filesystem upload failed", error);
    return new NextResponse(null, { status: size > configuredMax ? 413 : 400 });
  } finally {
    await unlink(temporary).catch(() => undefined);
  }
}

export async function GET(request: NextRequest, context: Context) {
  const authorized = await authorize(context);
  if (!authorized) return new NextResponse(null, { status: 404 });
  const file = filesystemPath(authorized.key);
  try {
    const info = await stat(file);
    if (!info.isFile()) return new NextResponse(null, { status: 404 });
    const range = request.headers.get("range");
    let start = 0, end = info.size - 1;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), end) : end;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= info.size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    }
    const responseHeaders = new Headers({ "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1), "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" });
    const download = request.nextUrl.searchParams.get("download");
    if (download) responseHeaders.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(download)}`);
    if (range) responseHeaders.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
    return new NextResponse(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, { status: range ? 206 : 200, headers: responseHeaders });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new NextResponse(null, { status: 404 });
    throw error;
  }
}
