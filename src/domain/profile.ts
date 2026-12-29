import type { Fact, FactKind } from "./facts";
import type { JobPreferences, SubmissionMode, TargetCountry } from "./preferences";

export type SourceKind = "cv" | "github";
export type SourceStatus = "processing" | "ready" | "failed";
/** `contact_only`: no language model was available, so only contact details were read. */
export type SourceCoverage = "full" | "contact_only";

export interface ProfileSource {
  id: string;
  kind: SourceKind;
  label: string;
  status: SourceStatus;
  coverage: SourceCoverage | null;
  error: string | null;
  storagePath: string | null;
}

export interface Profile {
  onboardingStep: OnboardingStep;
  onboardingCompleted: boolean;
  submissionMode: SubmissionMode;
  sources: ProfileSource[];
  facts: Fact[];
  preferences: Omit<JobPreferences, "countries"> | null;
  countries: TargetCountry[];
}

export const ONBOARDING_STEPS = ["cv", "sources", "review", "preferences", "countries", "summary"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function isOnboardingStep(value: string): value is OnboardingStep {
  return (ONBOARDING_STEPS as readonly string[]).includes(value);
}

export function furthestStep(a: OnboardingStep, b: OnboardingStep): OnboardingStep {
  return ONBOARDING_STEPS.indexOf(a) >= ONBOARDING_STEPS.indexOf(b) ? a : b;
}

export function nextStep(step: OnboardingStep): OnboardingStep {
  return ONBOARDING_STEPS[Math.min(ONBOARDING_STEPS.indexOf(step) + 1, ONBOARDING_STEPS.length - 1)];
}

export interface MissingItem {
  message: string;
  step: OnboardingStep;
}

/** Without these the job search cannot start. */
export function missingBeforeSearch(profile: Profile): MissingItem[] {
  const missing: MissingItem[] = [];
  if (!profile.preferences) missing.push({ message: "İş tercihleri", step: "preferences" });
  if (profile.countries.length === 0) missing.push({ message: "Çalışmak istediğin ülke", step: "preferences" });
  if (profile.countries.some((c) => !c.details)) missing.push({ message: "Ülkelerin çalışma izni", step: "countries" });
  return missing;
}

const REQUIRED_KINDS: Partial<Record<FactKind, string>> = {
  full_name: "Ad soyad",
  email: "E-posta",
  phone: "Telefon",
  education: "Eğitim",
  language: "Dil",
};

/** These can wait, but an application form will ask for them. */
export function missingBeforeApplying(profile: Profile): MissingItem[] {
  const confirmed = profile.facts.filter((f) => f.status === "confirmed");
  const missing: MissingItem[] = [];
  for (const [kind, message] of Object.entries(REQUIRED_KINDS)) {
    if (!confirmed.some((f) => f.kind === kind)) missing.push({ message, step: "review" });
  }
  for (const fact of confirmed) {
    if (fact.kind === "education" && !fact.value.field) {
      missing.push({ message: `Bölüm: ${fact.value.school}`, step: "review" });
    }
    if (fact.kind === "language" && !fact.value.level) {
      missing.push({ message: `Dil seviyesi: ${fact.value.name}`, step: "review" });
    }
  }
  if (!profile.preferences?.availability) missing.push({ message: "Başlama tarihi", step: "preferences" });
  return missing;
}
