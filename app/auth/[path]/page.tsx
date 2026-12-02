import { getOpenIDConfig } from "@/lib/config";
import { AutoSignIn } from "./auto-sign-in";
import { AuthView } from "@daveyplate/better-auth-ui";
import { authViewPaths } from "@daveyplate/better-auth-ui/server";

export const dynamicParams = false;
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return Object.values(authViewPaths).map((path) => ({ path }));
}

export default async function AuthPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;

  const oidc = getOpenIDConfig();
  const autoRedirect =
    process.env.OPENID_AUTO_REDIRECT === "true" &&
    process.env.OPENID_ENABLED === "true" &&
    oidc.enabled &&
    (path === "sign-in" || path === "sign-up");

  return (
    <main className="container mx-auto py-12 flex flex-col items-center justify-center gap-4 min-h-screen">
      {autoRedirect ? (
        <AutoSignIn providerId={oidc.id} path={path} />
      ) : (
        <AuthView path={path} className="bg-background shadow-none" />
      )}
    </main>
  );
}
