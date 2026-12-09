// The site a browser request comes from. Alerts challenges are signed for one site, so a look-alike
// page cannot collect a signature that works here: its Origin header differs from this server's host.
export function requestOrigin(request: Request): string | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return origin === `${local ? "http" : "https"}://${host}` ? origin : null;
}
