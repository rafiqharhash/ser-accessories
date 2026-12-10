import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/server/auth/admin/token";

const intlMiddleware = createMiddleware(routing);

const PUBLIC_ADMIN_API_PATHS = new Set([
  "/api/admin/auth/login",
  "/api/admin/auth/logout",
]);

// Next.js 16 renamed `middleware.ts` to `proxy.ts`.
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/admin")) {
    if (PUBLIC_ADMIN_API_PATHS.has(pathname)) {
      return NextResponse.next();
    }

    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = await verifyAdminToken(token);
    if (!session) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        },
        { status: 401 },
      );
    }

    return NextResponse.next();
  }

  const adminMatch = pathname.match(/^\/(ar|en)\/admin(\/|$)/);
  if (adminMatch) {
    const locale = adminMatch[1];
    const loginPath = `/${locale}/admin/login`;
    const isLoginRoute = pathname === loginPath || pathname.startsWith(`${loginPath}/`);

    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = await verifyAdminToken(token);

    if (isLoginRoute && session) {
      return NextResponse.redirect(new URL(`/${locale}/admin`, request.url));
    }

    if (!isLoginRoute && !session) {
      const loginUrl = new URL(loginPath, request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/api/admin/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
