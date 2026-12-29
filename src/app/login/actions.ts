"use server";

import { z } from "zod";
import { done, fail, type Result } from "@/application/result";
import { appUrl } from "@/infrastructure/env";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server-client";

export async function requestSignInLink(email: string): Promise<Result> {
  const parsed = z.email().max(200).safeParse(typeof email === "string" ? email.trim() : email);
  if (!parsed.success) return fail("Geçerli bir e-posta adresi yaz.");

  const db = await createSupabaseServerClient();
  const { error } = await db.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${appUrl()}/auth/callback` },
  });
  if (!error) return done;
  if (error.status === 429) return fail("Kısa sürede çok fazla bağlantı istendi. Birkaç dakika bekleyip tekrar dene.");
  console.error("Sign-in link could not be sent", error);
  return fail("Bağlantı gönderilemedi. Biraz sonra tekrar dene.");
}
