import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server-client";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const db = await createSupabaseServerClient();
  const { data } = await db.auth.getClaims();
  if (data?.claims) redirect("/");
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-5 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Job Finder</h1>
        <p className="text-muted">Profilini bir kez kur, başvurularda aynı soruları tekrar cevaplama.</p>
      </div>
      <LoginForm linkFailed={error === "link"} />
      <p className="text-sm text-muted">Şifre gerekmez. Hesabın yoksa ilk girişinde açılır.</p>
    </main>
  );
}
