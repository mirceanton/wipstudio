"use client";

import { AuthView } from "@daveyplate/better-auth-ui";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth/auth-client";
import { safeCallbackPath } from "@/lib/auth/safe-callback";

export function AutoSignIn({
  providerId,
  path,
}: {
  providerId: string;
  path: string;
}) {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.has("error")) {
      setFailed(true);
      return;
    }
    void authClient.signIn
      .oauth2({
        providerId,
        callbackURL: safeCallbackPath(
          params.get("redirectTo") || params.get("redirect")
        ),
        errorCallbackURL: "/auth/sign-in?error=sso_failed",
        disableRedirect: true,
      })
      .then(({ data, error }) => {
        if (error || !data?.url) {
          setFailed(true);
          return;
        }
        window.location.assign(data.url);
      })
      .catch(() => setFailed(true));
  }, [providerId]);

  if (failed) {
    return (
      <>
        <p role="alert">
          Single sign-on could not be completed. Please try again.
        </p>
        <AuthView path={path} className="bg-background shadow-none" />
      </>
    );
  }
  return <p role="status">Redirecting to single sign-on…</p>;
}
