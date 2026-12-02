import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { trackStem } from "@/lib/db/schema";
import { deleteS3File } from "@/lib/storage/s3";
import { authorizeStem } from "@/lib/stem-access";

export async function DELETE(_request: NextRequest, context: { params: Promise<{ trackId: string; versionId: string; stemId: string }> }) {
  const access = await authorizeStem(context);
  if (!access) return NextResponse.json({ error: "Version not found or access denied" }, { status: 404 });
  const { stemId } = await context.params;
  const [stem] = await db.select().from(trackStem).where(and(eq(trackStem.id, stemId), eq(trackStem.versionId, access.versionId))).limit(1);
  if (!stem) return NextResponse.json({ error: "Stem not found" }, { status: 404 });
  try {
    await deleteS3File(stem.audioUrl);
    await db.delete(trackStem).where(and(eq(trackStem.id, stemId), eq(trackStem.versionId, access.versionId)));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Stem deletion failed", error);
    return NextResponse.json({ error: "Unable to delete stem" }, { status: 500 });
  }
}
