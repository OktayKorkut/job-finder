import { groupKeyForUserFact } from "@/domain/extraction-plan";
import { FACT_KINDS, parseFactDraft, type FactKind } from "@/domain/facts";
import {
  countryDetailsListSchema, jobPreferencesSchema, SUBMISSION_MODES, type SubmissionMode,
} from "@/domain/preferences";
import { furthestStep, missingBeforeSearch, nextStep, type OnboardingStep } from "@/domain/profile";
import { decideReview } from "@/domain/review";
import type {
  AccountStore, CvFileStore, FactStore, OnboardingStore, PreferencesStore, ProfileReader, SourceStore,
} from "./ports";
import { done, fail, failValidation, succeed, type Result } from "./result";

/** Remembers progress so the user can leave and continue; going back never loses it. */
export async function finishStep(
  deps: { profile: ProfileReader; onboarding: OnboardingStore },
  step: OnboardingStep,
): Promise<void> {
  const { onboardingStep } = await deps.profile.load();
  const furthest = furthestStep(onboardingStep, nextStep(step));
  if (furthest !== onboardingStep) await deps.onboarding.setStep(furthest);
}

export async function saveFact(
  deps: { profile: ProfileReader; facts: FactStore },
  input: { id: string | null; kind: string; value: unknown },
): Promise<Result<{ id: string }>> {
  if (!(FACT_KINDS as readonly string[]).includes(input.kind)) return fail("Bu bilgi türü tanınmıyor.");
  const parsed = parseFactDraft(input.kind as FactKind, input.value);
  if (!parsed.success) return failValidation(parsed.error);

  const { facts } = await deps.profile.load();
  if (input.id && !facts.some((f) => f.id === input.id && f.kind === input.kind)) {
    return fail("Bu kayıt artık yok. Sayfayı yenile.");
  }
  const key = groupKeyForUserFact(facts, parsed.data, input.id);
  if ("duplicateOf" in key) return fail("Bu kayıt profilinde zaten var.");
  return succeed({ id: await deps.facts.save(input.id, key.groupKey, parsed.data) });
}

export async function reviewFacts(
  deps: { profile: ProfileReader; facts: FactStore },
  shownIds: string[],
  selectedIds: string[],
): Promise<Result> {
  const { facts } = await deps.profile.load();
  const decision = decideReview(facts, shownIds, selectedIds);
  if (!decision.ok) return fail("Bilgiler bu sırada değişmiş. Sayfayı yenileyip tekrar dene.");
  await deps.facts.decide(decision.confirm, decision.reject);
  return done;
}

export async function savePreferences(deps: { preferences: PreferencesStore }, input: unknown): Promise<Result> {
  const parsed = jobPreferencesSchema.safeParse(input);
  if (!parsed.success) return failValidation(parsed.error);
  await deps.preferences.savePreferences(parsed.data);
  return done;
}

export async function saveCountryDetails(
  deps: { profile: ProfileReader; preferences: PreferencesStore },
  input: unknown,
): Promise<Result> {
  const parsed = countryDetailsListSchema.safeParse(input);
  if (!parsed.success) return failValidation(parsed.error);
  const expected = (await deps.profile.load()).countries.map((c) => c.code).sort();
  const given = parsed.data.map((c) => c.code).sort();
  if (expected.join() !== given.join()) return fail("Ülke listen bu sırada değişmiş. Sayfayı yenile.");
  await deps.preferences.saveCountryDetails(parsed.data);
  return done;
}

export async function saveSubmissionMode(deps: { onboarding: OnboardingStore }, mode: string): Promise<Result> {
  if (!(SUBMISSION_MODES as readonly string[]).includes(mode)) return fail("Geçerli bir gönderim şekli seç.");
  await deps.onboarding.setSubmissionMode(mode as SubmissionMode);
  return done;
}

export async function completeOnboarding(deps: {
  profile: ProfileReader;
  onboarding: OnboardingStore;
}): Promise<Result> {
  const missing = missingBeforeSearch(await deps.profile.load());
  if (missing.length > 0) return fail(`Önce şunları tamamla: ${missing.map((m) => m.message).join(", ")}.`);
  await deps.onboarding.complete();
  return done;
}

export async function deleteSource(
  deps: { profile: ProfileReader; sources: SourceStore; files: CvFileStore },
  id: string,
): Promise<Result> {
  const source = (await deps.profile.load()).sources.find((s) => s.id === id);
  if (!source) return done; // Already gone, which is what the user asked for.
  if (source.storagePath) await deps.files.remove([source.storagePath]);
  await deps.sources.delete(id);
  return done;
}

export async function deleteAccount(deps: {
  profile: ProfileReader;
  files: CvFileStore;
  account: AccountStore;
}): Promise<void> {
  const paths = (await deps.profile.load()).sources.flatMap((s) => s.storagePath ?? []);
  if (paths.length > 0) await deps.files.remove(paths);
  await deps.account.delete();
}
