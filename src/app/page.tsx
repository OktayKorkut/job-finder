import { redirect } from "next/navigation";
import { loadProfile } from "@/composition/user-context";

export default async function HomePage() {
  const profile = await loadProfile();
  redirect(profile.onboardingCompleted ? "/profile" : `/onboarding/${profile.onboardingStep}`);
}
