"use client";

import { completeOnboarding } from "@/app/actions";
import { StepFooter } from "../step-footer";
import { useStep } from "../use-step";

export function SummaryActions({ blocked }: { blocked: boolean }) {
  const { submit, pending, message } = useStep("/profile");
  return (
    <StepFooter
      backHref="/onboarding/countries"
      message={message}
      pending={pending}
      disabled={blocked}
      label="Profilimi onayla"
      onSubmit={() => submit(completeOnboarding)}
    />
  );
}
