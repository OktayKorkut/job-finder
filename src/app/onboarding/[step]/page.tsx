import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadProfile } from "@/composition/user-context";
import { CountriesStep } from "@/components/steps/countries-step";
import { CvStep } from "@/components/steps/cv-step";
import { LinksStep } from "@/components/steps/links-step";
import { PreferencesStep } from "@/components/steps/preferences-step";
import { ReviewStep } from "@/components/steps/review-step";
import { SummaryActions } from "@/components/steps/summary-step";
import type { StepNavigation } from "@/components/steps/types";
import { STEP_TITLES } from "@/components/labels";
import { MissingList, ProfileOverview } from "@/components/profile-overview";
import { SubmissionModeChoice } from "@/components/submission-mode";
import { countryRule } from "@/domain/countries";
import { countryName, countryOptions, currencyOptions } from "@/domain/country-names";
import type { SingleFactKind } from "@/domain/facts";
import { experienceMonths, suggestSeniority } from "@/domain/preferences";
import {
  furthestStep, isOnboardingStep, missingBeforeApplying, missingBeforeSearch, nextStep, ONBOARDING_STEPS,
  type OnboardingStep, type Profile,
} from "@/domain/profile";
import { groupForReview } from "@/domain/review";

/** Reading a CV happens inside this page's upload action. */
export const maxDuration = 120;

export async function generateMetadata({ params }: PageProps<"/onboarding/[step]">): Promise<Metadata> {
  const { step } = await params;
  return { title: isOnboardingStep(step) ? STEP_TITLES[step] : undefined };
}

export default async function OnboardingPage({ params }: PageProps<"/onboarding/[step]">) {
  const { step } = await params;
  if (!isOnboardingStep(step)) notFound();
  const profile = await loadProfile();
  const editing = profile.onboardingCompleted;
  if (editing && step === "summary") redirect("/profile");
  if (!editing && furthestStep(profile.onboardingStep, step) !== profile.onboardingStep) {
    redirect(`/onboarding/${profile.onboardingStep}`);
  }
  const number = ONBOARDING_STEPS.indexOf(step) + 1;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8 sm:py-12">
      {editing ? (
        <Link href="/profile" className="self-start py-2 font-medium text-accent underline underline-offset-4">
          Profile dön
        </Link>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">
            Adım {number} / {ONBOARDING_STEPS.length}
          </p>
          <div className="h-1.5 rounded-full bg-line" aria-hidden>
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(number / ONBOARDING_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      )}
      <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{STEP_TITLES[step]}</h1>
      <StepContent step={step} profile={profile} navigation={navigationFor(step, profile)} />
    </main>
  );
}

function navigationFor(step: OnboardingStep, profile: Profile): StepNavigation {
  const next = nextStep(step);
  if (!profile.onboardingCompleted) {
    const index = ONBOARDING_STEPS.indexOf(step);
    return {
      nextHref: `/onboarding/${next}`,
      backHref: index > 0 ? `/onboarding/${ONBOARDING_STEPS[index - 1]}` : null,
      submitLabel: "Kaydet ve devam et",
    };
  }
  // New sources bring suggestions to review; new countries bring questions to answer.
  const continues = step === "cv" || step === "sources" || step === "preferences";
  return {
    nextHref: continues ? `/onboarding/${next}` : "/profile",
    backHref: null,
    submitLabel: continues ? "Kaydet ve devam et" : "Kaydet",
  };
}

function StepContent({
  step,
  profile,
  navigation,
}: {
  step: OnboardingStep;
  profile: Profile;
  navigation: StepNavigation;
}) {
  switch (step) {
    case "cv":
      return <CvStep sources={profile.sources} navigation={navigation} />;
    case "sources": {
      const link = (kind: SingleFactKind) => {
        const candidates = profile.facts.filter((f) => f.kind === kind && f.status !== "rejected");
        const fact = candidates.find((f) => f.status === "confirmed") ?? candidates[0];
        return fact && "text" in fact.value ? fact.value.text : "";
      };
      return (
        <LinksStep
          initial={{ github: link("github"), linkedin: link("linkedin"), website: link("website") }}
          navigation={navigation}
        />
      );
    }
    case "review":
      return <ReviewStep groups={groupForReview(profile.facts)} sources={profile.sources} navigation={navigation} />;
    case "preferences": {
      const saved = profile.preferences;
      const suggested = saved ? null : suggestSeniority(experienceMonths(profile.facts, new Date()));
      const titles = profile.facts.flatMap((f) =>
        f.kind === "experience" && f.status === "confirmed" ? f.value.title : [],
      );
      return (
        <PreferencesStep
          initial={{
            roles: saved?.roles ?? [],
            seniorities: saved?.seniorities ?? (suggested ? [suggested] : []),
            workModes: saved?.workModes ?? [],
            employmentTypes: saved?.employmentTypes ?? ["full_time"],
            openToRelocation: saved?.openToRelocation ?? false,
            availability: saved?.availability ?? "",
            noticeWeeks: saved?.noticeWeeks ?? null,
            availableFrom: saved?.availableFrom ?? null,
            countries: profile.countries.map(({ code, cities }) => ({ code, cities })),
          }}
          roleSuggestions={[...new Set(titles)].slice(0, 6)}
          suggestedSeniority={suggested}
          countries={countryOptions()}
          today={new Date().toISOString().slice(0, 10)}
          navigation={navigation}
        />
      );
    }
    case "countries":
      if (profile.countries.length === 0) redirect("/onboarding/preferences");
      return (
        <CountriesStep
          currencies={currencyOptions()}
          navigation={navigation}
          items={profile.countries.map(({ code, details }) => {
            const rule = countryRule(code);
            return {
              name: countryName(code),
              questions: rule.questions,
              initial: details ?? {
                code,
                workAuthorization: null,
                permitType: "",
                salaryMin: null,
                salaryCurrency: rule.currency,
                salaryPeriod: rule.salaryPeriod,
                salaryBasis: rule.salaryBasis,
                answers: {},
              },
            };
          })}
        />
      );
    case "summary": {
      const blocking = missingBeforeSearch(profile);
      return (
        <div className="flex flex-col gap-6">
          <MissingList title="Devam etmek için tamamla" items={blocking} />
          <MissingList
            title="İlk başvurudan önce tamamla (şimdi zorunlu değil)"
            items={missingBeforeApplying(profile)}
          />
          <ProfileOverview profile={profile} />
          <SubmissionModeChoice initial={profile.submissionMode} />
          <SummaryActions blocked={blocking.length > 0} />
        </div>
      );
    }
  }
}
