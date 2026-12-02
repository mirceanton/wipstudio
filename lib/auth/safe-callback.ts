/** Keep post-login redirects within this application. */
export function safeCallbackPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/projects";
  }
  try {
    const origin = "https://wipstudio.invalid";
    const url = new URL(value, origin);
    if (url.origin !== origin || /[\u0000-\u001f\u007f]/.test(value))
      return "/projects";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/projects";
  }
}
