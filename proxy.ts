import { NextResponse, NextRequest } from "next/server";
import { getOpenIDConfig } from "@/lib/config";
import { auth } from "@/lib/auth/auth";

export async function proxy(request: NextRequest) {
  const isAuthenticated = await auth.api.getSession({
    headers: request.headers,
  });

  // If the user is authenticated, redirect to projects page
  if (isAuthenticated) {
    return NextResponse.redirect(new URL("/projects", request.url));
  }

  if (
    request.nextUrl.pathname === "/" &&
    process.env.OPENID_AUTO_REDIRECT === "true" &&
    process.env.OPENID_ENABLED === "true" &&
    getOpenIDConfig().enabled
  ) {
    return NextResponse.redirect(new URL("/auth/sign-in", request.url));
  }

  // If not authenticated, proceed to the requested auth page
  return NextResponse.next();
}

export const config = {
  matcher: ["/auth/((?!sign-out).*)", "/"],
};
