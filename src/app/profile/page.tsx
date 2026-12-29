import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MissingList, ProfileOverview } from "@/components/profile-overview";
import { SubmissionModeChoice } from "@/components/submission-mode";
import { Notice } from "@/components/ui";
import { loadProfile, requireUserContext } from "@/composition/user-context";
import { missingBeforeApplying, missingBeforeSearch } from "@/domain/profile";
import { AccountSection } from "./account-section";

export const metadata: Metadata = { title: "Profil" };

export default async function ProfilePage() {
  const [profile, { email }] = await Promise.all([loadProfile(), requireUserContext()]);
  if (!profile.onboardingCompleted) redirect("/");
  const blocking = missingBeforeSearch(profile);
  const missing = missingBeforeApplying(profile);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Profilin</h1>
      {blocking.length === 0 && (
        <Notice>
          {missing.length === 0 ? "Profilin tamam." : "Profilin aramaya hazır, birkaç bilgi eksik."} İlan arama henüz
          açılmadı; açıldığında bu bilgilerle başlayacak.
        </Notice>
      )}
      <MissingList title="İlan aramadan önce tamamla" items={blocking} />
      <MissingList title="İlk başvurudan önce tamamla" items={missing} />
      <ProfileOverview profile={profile} />
      <SubmissionModeChoice initial={profile.submissionMode} />
      <AccountSection email={email} />
    </main>
  );
}
