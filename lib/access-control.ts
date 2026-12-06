import { db } from "@/lib/db/db";
import { project } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// Callers authenticate the session before checking whether the project exists.
export async function checkProjectAccess(projectId: string, userId: string) {
  const [record] = await db.select().from(project).where(eq(project.id, projectId)).limit(1);
  return {
    hasAccess: !!record && !!userId,
    isOwner: !!record && record.ownerId === userId,
    project: record ?? null,
  };
}
