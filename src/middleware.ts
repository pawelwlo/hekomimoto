import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { LOCALE_COOKIE, resolveLocaleFromRequest } from "./lib/geo-locale";

const intlMiddleware = createMiddleware(routing);

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const CANONICAL_HOST = "www.hekomimoto.com";

function withLocaleCookie(response: NextResponse, locale: "pl" | "en") {
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  return response;
}

/** Force HTTPS + www in production so http:// and apex never serve the app. */
function canonicalRedirect(request: NextRequest): NextResponse | null {
  const host = (request.headers.get("host") || "")
    .split(":")[0]
    ?.toLowerCase();

  // Skip local / preview hosts
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".vercel.app") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  ) {
    return null;
  }

  const proto = (
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "")
  ).toLowerCase();

  const needsHttps = proto === "http";
  const needsWww = host === "hekomimoto.com";

  if (!needsHttps && !needsWww) return null;

  const url = request.nextUrl.clone();
  url.protocol = "https:";
  url.hostname = CANONICAL_HOST;
  url.port = "";
  // 301 is more widely handled than 308 by older clients / proxies
  return NextResponse.redirect(url, 301);
}

export default async function middleware(request: NextRequest) {
  const canonical = canonicalRedirect(request);
  if (canonical) return canonical;

  const { pathname } = request.nextUrl;

  // Explicit locale-prefixed URLs win (and set the locale cookie).
  // Must run before the "saved en cookie → prefix /en" logic, otherwise
  // /pl/contact becomes /en/pl/contact and 404s.
  if (pathname === "/pl" || pathname.startsWith("/pl/")) {
    return withLocaleCookie(intlMiddleware(request), "pl");
  }
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    return withLocaleCookie(intlMiddleware(request), "en");
  }

  // Already decided for this browser
  const existing = request.cookies.get(LOCALE_COOKIE)?.value;
  if (existing === "en") {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/en" : `/en${pathname}`;
    if (url.pathname !== pathname) {
      return withLocaleCookie(NextResponse.redirect(url), "en");
    }
    return withLocaleCookie(intlMiddleware(request), "en");
  }
  if (existing === "pl") {
    return withLocaleCookie(intlMiddleware(request), "pl");
  }

  // First visit: geo → locale
  const locale = await resolveLocaleFromRequest(request);

  if (locale === "en") {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/en" : `/en${pathname}`;
    return withLocaleCookie(NextResponse.redirect(url), "en");
  }

  return withLocaleCookie(intlMiddleware(request), "pl");
}

export const config = {
  matcher: [
    "/",
    "/(pl|en)/:path*",
    "/((?!api|admin|_next|_vercel|.*\\..*).*)",
  ],
};
