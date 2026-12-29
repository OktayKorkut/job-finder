import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { CvExtractor, Logger } from "@/application/ports";
import { ClaudeCvExtractor } from "@/infrastructure/extraction/claude-extractor";
import { ContactOnlyCvExtractor } from "@/infrastructure/extraction/contact-extractor";
import { PdfAndWordTextReader } from "@/infrastructure/extraction/document-text-reader";
import { GithubPublicRepositories } from "@/infrastructure/github/public-repositories";
import {
  SupabaseAccountStore, SupabaseCvFileStore, SupabaseFactStore, SupabaseOnboardingStore, SupabasePreferencesStore,
  SupabaseProfileReader, SupabaseSourceStore,
} from "@/infrastructure/supabase/profile-repository";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server-client";

const DEFAULT_MODEL = "claude-opus-5-6";

const logger: Logger = {
  error: (message, cause) => console.error(message, cause),
};

function createCvExtractor(): CvExtractor {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return new ContactOnlyCvExtractor();
  const client = new Anthropic({ apiKey, timeout: 50_000, maxRetries: 1 });
  return new ClaudeCvExtractor(client, process.env.ANTHROPIC_MODEL || DEFAULT_MODEL);
}

/**
 * The one place where implementations are chosen. Pages and actions call this first,
 * so nothing user-specific runs without a verified session.
 */
export const requireUserContext = cache(async () => {
  const db = await createSupabaseServerClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const userId = data.claims.sub;

  return {
    email: typeof data.claims.email === "string" ? data.claims.email : "",
    profile: new SupabaseProfileReader(db),
    onboarding: new SupabaseOnboardingStore(db, userId),
    sources: new SupabaseSourceStore(db, userId),
    facts: new SupabaseFactStore(db),
    preferences: new SupabasePreferencesStore(db, userId),
    files: new SupabaseCvFileStore(db, userId),
    account: new SupabaseAccountStore(db),
    documents: new PdfAndWordTextReader(),
    extractor: createCvExtractor(),
    code: new GithubPublicRepositories(),
    logger,
    newId: () => crypto.randomUUID(),
    signOut: () => db.auth.signOut({ scope: "local" }),
  };
});

/** One load per request, shared by the layout and the page. */
export const loadProfile = cache(async () => (await requireUserContext()).profile.load());
