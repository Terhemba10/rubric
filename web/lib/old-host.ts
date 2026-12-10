// The site moved from rubric-web-rho.vercel.app to rubric-jury.vercel.app. Until the Telegram webhook and the
// cron job use the new address, the old one must keep answering them, so the redirect for page visits stays
// off unless REDIRECT_OLD_HOST=1.
export const OLD_HOST = "rubric-web-rho.vercel.app";
export const NEW_HOST = "rubric-jury.vercel.app";
const KEEP = ["/api/telegram", "/api/tick"];

/** Where a request to the old host should go, or null when it should be served where it is. */
export function oldHostRedirect(flag: string | undefined, host: string | null, method: string, pathname: string, search: string): string | null {
  if (flag !== "1") return null;
  if (host?.toLowerCase() !== OLD_HOST) return null;
  if (method !== "GET" && method !== "HEAD") return null;
  if (KEEP.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return `https://${NEW_HOST}${pathname}${search}`;
}
