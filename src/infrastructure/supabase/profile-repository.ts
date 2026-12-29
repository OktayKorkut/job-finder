import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AccountStore, CvFile, CvFileStore, FactStore, OnboardingStore, PreferencesStore, ProfileReader, SourceStore,
} from "@/application/ports";
import type { ExtractionPlan } from "@/domain/extraction-plan";
import { parseFactDraft, type Fact, type FactDraft, type FactKind, type FactStatus } from "@/domain/facts";
import {
  countryDetailsSchema, jobPreferencesSchema, type CountryDetails, type JobPreferences, type SubmissionMode,
  type TargetCountry,
} from "@/domain/preferences";
import type {
  OnboardingStep, Profile, ProfileSource, SourceCoverage, SourceKind, SourceStatus,
} from "@/domain/profile";
import type { Database, Json } from "./database.types";

type Client = SupabaseClient<Database>;
type CountryRow = Database["public"]["Tables"]["target_countries"]["Row"];

const CV_BUCKET = "cvs";
const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function check(operation: string, error: { message: string } | null): void {
  if (error) throw new Error(`${operation}: ${error.message}`, { cause: error });
}

export class SupabaseProfileReader implements ProfileReader {
  constructor(private readonly db: Client) {}

  async load(): Promise<Profile> {
    const [profile, sources, facts, preferences, countries] = await Promise.all([
      this.db.from("profiles").select("*").single(),
      this.db.from("profile_sources").select("*").order("created_at"),
      this.db.from("profile_facts").select("*, fact_sources(source_id)").order("created_at").order("id"),
      this.db.from("job_preferences").select("*").maybeSingle(),
      this.db.from("target_countries").select("*").order("position"),
    ]);
    check("load profile", profile.error ?? sources.error ?? facts.error ?? preferences.error ?? countries.error);
    return {
      onboardingStep: profile.data!.onboarding_step as OnboardingStep,
      onboardingCompleted: profile.data!.onboarding_completed_at !== null,
      submissionMode: profile.data!.submission_mode as SubmissionMode,
      sources: sources.data!.map(toSource),
      facts: facts.data!.map(toFact),
      preferences: preferences.data && toPreferences(preferences.data, countries.data!),
      countries: countries.data!.map(toCountry),
    };
  }
}

function toSource(row: Database["public"]["Tables"]["profile_sources"]["Row"]): ProfileSource {
  return {
    id: row.id,
    kind: row.kind as SourceKind,
    label: row.label,
    status: row.status as SourceStatus,
    coverage: row.coverage as SourceCoverage | null,
    error: row.error,
    storagePath: row.storage_path,
  };
}

function toFact(
  row: Database["public"]["Tables"]["profile_facts"]["Row"] & { fact_sources: { source_id: string }[] },
): Fact {
  const draft = parseFactDraft(row.kind as FactKind, row.value);
  if (!draft.success) throw new Error(`Stored fact ${row.id} is invalid`, { cause: draft.error });
  return {
    ...draft.data,
    id: row.id,
    groupKey: row.group_key,
    status: row.status as FactStatus,
    sourceIds: row.fact_sources.map((s) => s.source_id),
  };
}

function toPreferences(
  row: Database["public"]["Tables"]["job_preferences"]["Row"],
  countries: CountryRow[],
): JobPreferences {
  return jobPreferencesSchema.parse({
    roles: row.roles,
    seniorities: row.seniorities,
    workModes: row.work_modes,
    employmentTypes: row.employment_types,
    openToRelocation: row.open_to_relocation,
    availability: row.availability,
    noticeWeeks: row.notice_weeks,
    availableFrom: row.available_from,
    countries: countries.map(({ code, cities }) => ({ code, cities })),
  });
}

function toCountry(row: CountryRow): TargetCountry {
  return {
    code: row.code,
    cities: row.cities,
    details:
      row.work_authorization === null
        ? null
        : countryDetailsSchema.parse({
            code: row.code,
            workAuthorization: row.work_authorization,
            permitType: row.permit_type,
            salaryMin: row.salary_min,
            salaryCurrency: row.salary_currency,
            salaryPeriod: row.salary_period,
            salaryBasis: row.salary_basis,
            answers: row.answers,
          }),
  };
}

export class SupabaseOnboardingStore implements OnboardingStore {
  constructor(private readonly db: Client, private readonly userId: string) {}

  setStep(step: OnboardingStep) {
    return this.update({ onboarding_step: step });
  }
  complete() {
    return this.update({ onboarding_completed_at: new Date().toISOString() });
  }
  setSubmissionMode(mode: SubmissionMode) {
    return this.update({ submission_mode: mode });
  }
  private async update(values: Database["public"]["Tables"]["profiles"]["Update"]) {
    const { error } = await this.db.from("profiles").update(values).eq("user_id", this.userId);
    check("update profile", error);
  }
}

export class SupabaseSourceStore implements SourceStore {
  constructor(private readonly db: Client, private readonly userId: string) {}

  async create(source: Pick<ProfileSource, "id" | "kind" | "label" | "storagePath">) {
    const { error } = await this.db.from("profile_sources").insert({
      id: source.id,
      user_id: this.userId,
      kind: source.kind,
      label: source.label,
      storage_path: source.storagePath,
    });
    check("create source", error);
  }

  async applyExtraction(sourceId: string, coverage: SourceCoverage, plan: ExtractionPlan) {
    const { error } = await this.db.rpc("apply_extraction", {
      p_source_id: sourceId,
      p_coverage: coverage,
      p_inserts: plan.inserts.map(({ draft, groupKey }) => ({
        kind: draft.kind,
        group_key: groupKey,
        value: draft.value,
      })) as Json,
      p_updates: plan.updates.map(({ id, draft }) => ({ id, value: draft.value })) as Json,
      p_links: plan.links,
    });
    check("apply extraction", error);
  }

  async markFailed(sourceId: string, message: string) {
    const { error } = await this.db
      .from("profile_sources")
      .update({ status: "failed", error: message })
      .eq("id", sourceId);
    check("mark source failed", error);
  }

  async delete(sourceId: string) {
    const { error } = await this.db.rpc("delete_source", { p_source_id: sourceId });
    check("delete source", error);
  }
}

export class SupabaseFactStore implements FactStore {
  constructor(private readonly db: Client) {}

  async decide(confirm: string[], reject: string[]) {
    const { error } = await this.db.rpc("decide_facts", { p_confirm: confirm, p_reject: reject });
    check("decide facts", error);
  }

  async save(id: string | null, groupKey: string, draft: FactDraft) {
    const { data, error } = await this.db.rpc("save_user_fact", {
      p_id: id as string, // The generated type does not know that the argument may be null.
      p_kind: draft.kind,
      p_group_key: groupKey,
      p_value: draft.value as Json,
    });
    check("save fact", error);
    return data!;
  }
}

export class SupabasePreferencesStore implements PreferencesStore {
  constructor(private readonly db: Client, private readonly userId: string) {}

  async savePreferences(p: JobPreferences) {
    const { error } = await this.db.rpc("save_job_preferences", {
      p_preferences: {
        roles: p.roles,
        seniorities: p.seniorities,
        work_modes: p.workModes,
        employment_types: p.employmentTypes,
        open_to_relocation: p.openToRelocation,
        availability: p.availability,
        notice_weeks: p.noticeWeeks,
        available_from: p.availableFrom,
      },
      p_countries: p.countries.map(({ code, cities }, position) => ({ code, cities, position })),
    });
    check("save preferences", error);
  }

  async saveCountryDetails(details: CountryDetails[]) {
    const rows = details.map((d) => ({
      user_id: this.userId,
      code: d.code,
      work_authorization: d.workAuthorization,
      permit_type: d.permitType,
      salary_min: d.salaryMin,
      salary_currency: d.salaryCurrency,
      salary_period: d.salaryPeriod,
      salary_basis: d.salaryBasis,
      answers: d.answers,
    }));
    const { error } = await this.db.from("target_countries").upsert(rows, { onConflict: "user_id,code" });
    check("save country details", error);
  }
}

export class SupabaseCvFileStore implements CvFileStore {
  constructor(private readonly db: Client, private readonly userId: string) {}

  async upload(sourceId: string, file: CvFile) {
    const path = `${this.userId}/${sourceId}.${file.format}`;
    const { error } = await this.db.storage
      .from(CV_BUCKET)
      .upload(path, file.bytes, { contentType: MIME[file.format] });
    check("upload CV", error);
    return path;
  }

  async remove(paths: string[]) {
    const { error } = await this.db.storage.from(CV_BUCKET).remove(paths);
    check("remove CV", error);
  }
}

export class SupabaseAccountStore implements AccountStore {
  constructor(private readonly db: Client) {}

  async delete() {
    const { error } = await this.db.rpc("delete_own_account");
    check("delete account", error);
  }
}
