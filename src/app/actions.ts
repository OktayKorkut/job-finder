"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addCv } from "@/application/add-cv";
import { addLinks } from "@/application/add-links";
import * as profileActions from "@/application/profile-actions";
import { fail, type Result } from "@/application/result";
import { requireUserContext } from "@/composition/user-context";
import type { CountryDetailsInput, JobPreferencesInput } from "@/domain/preferences";

const INVALID = fail("İstek anlaşılamadı. Sayfayı yenileyip tekrar dene.");
const ids = z.array(z.uuid()).max(1000);

function refreshed<T extends Result<unknown>>(result: T): T {
  revalidatePath("/", "layout");
  return result;
}

export async function uploadCv(form: FormData): Promise<Result> {
  const context = await requireUserContext();
  const file = form.get("file");
  if (!(file instanceof File)) return INVALID;
  return refreshed(await addCv(context, file.name, new Uint8Array(await file.arrayBuffer())));
}

export async function removeSource(id: string): Promise<Result> {
  const context = await requireUserContext();
  if (!z.uuid().safeParse(id).success) return INVALID;
  return refreshed(await profileActions.deleteSource(context, id));
}

export async function continueFromCv(): Promise<void> {
  const context = await requireUserContext();
  await profileActions.finishStep(context, "cv");
  revalidatePath("/", "layout");
}

export async function submitLinks(input: { github: string; linkedin: string; website: string }): Promise<Result> {
  const context = await requireUserContext();
  const text = z.string().max(300);
  const parsed = z.object({ github: text, linkedin: text, website: text }).safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await addLinks(context, parsed.data);
  if (result.ok) await profileActions.finishStep(context, "sources");
  return refreshed(result);
}

export async function saveFact(input: { id: string | null; kind: string; value: unknown }): Promise<Result<{ id: string }>> {
  const context = await requireUserContext();
  const parsed = z.object({ id: z.uuid().nullable(), kind: z.string(), value: z.unknown() }).safeParse(input);
  if (!parsed.success) return INVALID;
  return refreshed(await profileActions.saveFact(context, parsed.data));
}

export async function submitReview(shownIds: string[], selectedIds: string[]): Promise<Result> {
  const context = await requireUserContext();
  const shown = ids.safeParse(shownIds);
  const selected = ids.safeParse(selectedIds);
  if (!shown.success || !selected.success) return INVALID;
  const result = await profileActions.reviewFacts(context, shown.data, selected.data);
  if (result.ok) await profileActions.finishStep(context, "review");
  return refreshed(result);
}

export async function submitPreferences(input: JobPreferencesInput): Promise<Result> {
  const context = await requireUserContext();
  const result = await profileActions.savePreferences(context, input);
  if (result.ok) await profileActions.finishStep(context, "preferences");
  return refreshed(result);
}

export async function submitCountries(input: CountryDetailsInput[]): Promise<Result> {
  const context = await requireUserContext();
  const result = await profileActions.saveCountryDetails(context, input);
  if (result.ok) await profileActions.finishStep(context, "countries");
  return refreshed(result);
}

export async function changeSubmissionMode(mode: string): Promise<Result> {
  const context = await requireUserContext();
  return refreshed(await profileActions.saveSubmissionMode(context, mode));
}

export async function completeOnboarding(): Promise<Result> {
  const context = await requireUserContext();
  return refreshed(await profileActions.completeOnboarding(context));
}

export async function signOut(): Promise<void> {
  const context = await requireUserContext();
  await context.signOut();
  redirect("/login");
}

export async function deleteAccount(): Promise<Result> {
  const context = await requireUserContext();
  try {
    await profileActions.deleteAccount(context);
  } catch (error) {
    context.logger.error("Account deletion failed", error);
    return fail("Hesap silinemedi. Biraz sonra tekrar dene.");
  }
  await context.signOut();
  redirect("/login");
}
