import { NextResponse, type NextRequest } from "next/server";
import { oldHostRedirect } from "@/lib/old-host";

// 308 from the old address to the new one for page visits, when REDIRECT_OLD_HOST=1. Off by default.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const to = oldHostRedirect(process.env.REDIRECT_OLD_HOST, host, request.method, pathname, search);
  return to ? NextResponse.redirect(to, 308) : NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/telegram|api/tick|_next/static|_next/image|favicon.ico).*)"],
};
