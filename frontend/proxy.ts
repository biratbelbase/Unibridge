import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const publicRoutes = ["/about", "/contact", "/landing", "/explore"];

const authRoutes = [
  "/login",
  "/signup",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
];

function proxyHandler(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get("token")?.value;
  const isAuthenticated = !!token;

  const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));
  const isPublicRoute = publicRoutes.some((route) =>
    pathname.startsWith(route)
  );

  // Logged-out user tries to access a protected page
  if (!isAuthenticated && !isAuthRoute && !isPublicRoute) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirect", encodeURIComponent(pathname));
    return NextResponse.redirect(redirectUrl);
  }

  // Logged-in user tries to access auth pages
  if (isAuthenticated && isAuthRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

// Next.js 16 requires both named "proxy" export AND default export
export const proxy = proxyHandler;
export default proxyHandler;

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|images|assets|.*\\.png$|.*\\.jpg$|.*\\.svg$|.*\\.css$|.*\\.js$).*)",
  ],
};
