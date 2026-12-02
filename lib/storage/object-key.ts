/** Verify that a client-supplied key belongs to the project being accessed. */
export function isProjectObjectKey(projectId: string, key: string): boolean {
  const prefix = `${projectId}/tracks/`;
  if (!key.startsWith(prefix)) return false;
  const filename = key.slice(prefix.length);
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$(?![\s\S])/.test(filename);
}
