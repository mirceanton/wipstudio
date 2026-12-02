import { eq } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { trackStem } from "@/lib/db/schema";
import { deleteS3File } from "@/lib/storage/s3";

/** Delete stem objects before their rows are removed by version cascade. */
export async function deleteVersionStemFiles(versionId: string) {
  const stems = await db.select({ audioUrl: trackStem.audioUrl }).from(trackStem).where(eq(trackStem.versionId, versionId));
  for (const stem of stems) await deleteS3File(stem.audioUrl);
}
