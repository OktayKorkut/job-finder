import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/infrastructure/supabase/session-proxy";

const PUBLIC_PATHS = ["/login", "/auth/callback"];

export async function proxy(request: NextRequest) {
  const { response, signedIn } = await refreshSession(request);
  const isPublic = PUBLIC_PATHS.includes(request.nextUrl.pathname);
  if (signedIn || isPublic) return response;

  const redirect = NextResponse.redirect(new URL("/login", request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
