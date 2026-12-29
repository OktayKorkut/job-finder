import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/infrastructure/env";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server-client";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const db = await createSupabaseServerClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${appUrl()}/`);
  }
  return NextResponse.redirect(`${appUrl()}/login?error=link`);
}
