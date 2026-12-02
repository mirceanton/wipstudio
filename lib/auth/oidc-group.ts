/** Validate membership using the provider's authenticated UserInfo endpoint. */
export async function getGroupRestrictedUserInfo(
  accessToken: string | undefined,
  userInfoUrl: string,
  requiredGroup: string,
) {
  if (!accessToken || !userInfoUrl || !requiredGroup) return null;
  try {
    const response = await fetch(userInfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const profile: unknown = await response.json();
    if (!profile || typeof profile !== "object") return null;
    const record = profile as Record<string, unknown>;
    if (!Array.isArray(record.groups) || !record.groups.some((group) => group === requiredGroup)) return null;
    if (typeof record.sub !== "string" || !record.sub || typeof record.email !== "string" || !record.email || typeof record.name !== "string" || !record.name) return null;
    return {
      id: record.sub,
      email: record.email,
      name: record.name,
      emailVerified: record.email_verified === true,
      image: typeof record.picture === "string" ? record.picture : undefined,
    };
  } catch (error) {
    console.error("OIDC userinfo verification failed", error);
    return null;
  }
}
