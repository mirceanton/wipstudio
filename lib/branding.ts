export const DEFAULT_APP_NAME = "WIPStudio";
export const DEFAULT_APP_LOGO = "/icon0.svg";

/** Branding is read on the server at request time, including in built images. */
export function getBranding() {
  const name = process.env.APP_NAME?.trim() || DEFAULT_APP_NAME;
  const candidate = process.env.APP_LOGO_URL?.trim();
  let logoUrl = DEFAULT_APP_LOGO;
  if (candidate && !/[\x00-\x1f\x7f]/.test(candidate)) {
    try {
      // Allow same-origin paths and absolute HTTP(S) image URLs, but not
      // protocol-relative paths, script URLs, or embedded credentials.
      if (candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\")) {
        logoUrl = candidate;
      } else {
        const url = new URL(candidate);
        if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password) {
          logoUrl = url.href;
        }
      }
    } catch {
      // Invalid values retain the built-in logo.
    }
  }
  return { name, logoUrl };
}
