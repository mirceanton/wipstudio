import { authorizeStem, type StemContext } from "@/lib/stem-access";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { trackStem } from "@/lib/db/schema";
import { uploadRequestSchema } from "@/lib/validations/track";
import { filesystemEnabled, uploadToken, verifyUploadToken } from "@/lib/storage/filesystem";
import { generatePresignedGetUrl, generatePresignedPutUrl, getFileHeader } from "@/lib/storage/s3";
import { validateAudioFile } from "@/lib/file-validator";

export async function GET(_request: NextRequest, context: StemContext) {
  const access = await authorizeStem(context);
  if (!access) return NextResponse.json({ error: "Version not found or access denied" }, { status: 404 });
  const stems = await db.select().from(trackStem).where(eq(trackStem.versionId, access.versionId));
  return NextResponse.json(await Promise.all(stems.map(async ({ audioUrl, ...stem }) => ({
    ...stem, downloadUrl: await generatePresignedGetUrl(audioUrl, 3600, `${stem.label.replace(/[^a-zA-Z0-9 _.-]/g, "_")}.${audioUrl.split(".").pop()}`),
  }))));
}

export async function POST(request: NextRequest, context: StemContext) {
  const access = await authorizeStem(context);
  if (!access) return NextResponse.json({ error: "Version not found or access denied" }, { status: 404 });
  try {
    const body = await request.json();
    if (body.action === "initiate") {
      const { fileName, fileType } = uploadRequestSchema.parse({ ...body, projectId: access.projectId });
      const extension = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
      const filename = `stem_${nanoid()}${extension}`;
      const key = `${access.projectId}/tracks/${filename}`;
      const expires = Date.now() + 15 * 60 * 1000;
      const uploadUrl = filesystemEnabled()
        ? `/api/storage/${access.projectId}/${encodeURIComponent(filename)}?expires=${expires}&token=${uploadToken(key, access.userId, expires)}`
        : await generatePresignedPutUrl(key, 900, fileType);
      return NextResponse.json({ uploadUrl, key, expires, token: uploadToken(`${key}:${access.versionId}`, access.userId, expires) });
    }
    const { key, expires, token, label } = z.object({ key: z.string(), expires: z.number(), token: z.string(), label: z.string().trim().min(1).max(100) }).parse(body);
    if (!key.startsWith(`${access.projectId}/tracks/stem_`) || !verifyUploadToken(`${key}:${access.versionId}`, access.userId, expires, token)) {
      return NextResponse.json({ error: "Invalid upload" }, { status: 403 });
    }
    const validation = validateAudioFile(await getFileHeader(key, 50));
    if (!validation.isValid) return NextResponse.json({ error: validation.error || "Invalid audio file" }, { status: 400 });
    const [stem] = await db.insert(trackStem).values({ id: nanoid(), versionId: access.versionId, label, audioUrl: key }).returning();
    return NextResponse.json({ id: stem.id }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Invalid stem data" }, { status: 400 });
    console.error("Stem upload failed", error);
    return NextResponse.json({ error: "Unable to attach stem" }, { status: 500 });
  }
}
