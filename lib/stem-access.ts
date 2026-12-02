import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/db";
import { track, trackVersion } from "@/lib/db/schema";
import { checkProjectAccess } from "@/lib/access-control";

export type StemContext = { params: Promise<{ trackId: string; versionId: string }> };
export async function authorizeStem(context: StemContext) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { trackId, versionId } = await context.params;
  const [record] = await db.select({ projectId: track.projectId }).from(trackVersion)
    .innerJoin(track, eq(trackVersion.trackId, track.id))
    .where(and(eq(trackVersion.id, versionId), eq(track.id, trackId))).limit(1);
  if (!record || !(await checkProjectAccess(record.projectId, session.user.id)).hasAccess) return null;
  return { ...record, userId: session.user.id, versionId };
}
