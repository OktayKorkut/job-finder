import type { ExtractionPlan } from "@/domain/extraction-plan";
import type { FactDraft } from "@/domain/facts";
import type { CountryDetails, JobPreferences, SubmissionMode } from "@/domain/preferences";
import type { OnboardingStep, Profile, ProfileSource, SourceCoverage } from "@/domain/profile";

/** Every method works on the signed-in user's data; an implementation is bound to one user. */
export interface ProfileReader {
  load(): Promise<Profile>;
}

export interface OnboardingStore {
  setStep(step: OnboardingStep): Promise<void>;
  complete(): Promise<void>;
  setSubmissionMode(mode: SubmissionMode): Promise<void>;
}

export interface SourceStore {
  create(source: Pick<ProfileSource, "id" | "kind" | "label" | "storagePath">): Promise<void>;
  applyExtraction(sourceId: string, coverage: SourceCoverage, plan: ExtractionPlan): Promise<void>;
  markFailed(sourceId: string, message: string): Promise<void>;
  delete(sourceId: string): Promise<void>;
}

export interface FactStore {
  decide(confirm: string[], reject: string[]): Promise<void>;
  save(id: string | null, groupKey: string, draft: FactDraft): Promise<string>;
}

export interface PreferencesStore {
  savePreferences(preferences: JobPreferences): Promise<void>;
  saveCountryDetails(details: CountryDetails[]): Promise<void>;
}

export interface CvFileStore {
  /** Returns the path the file was stored under. */
  upload(sourceId: string, file: CvFile): Promise<string>;
  remove(paths: string[]): Promise<void>;
}

export interface AccountStore {
  delete(): Promise<void>;
}

export type CvFormat = "pdf" | "docx";
export interface CvFile {
  name: string;
  format: CvFormat;
  bytes: Uint8Array;
}

export interface DocumentTextReader {
  read(file: CvFile): Promise<string>;
}

export interface CvExtraction {
  coverage: SourceCoverage;
  facts: FactDraft[];
}
export interface CvExtractor {
  extract(text: string): Promise<CvExtraction>;
}

export interface CodeRepository {
  name: string;
  description: string;
  url: string;
  language: string;
}
export interface CodeProfileReader {
  publicRepositories(username: string): Promise<CodeRepository[]>;
}

export interface Logger {
  error(message: string, cause: unknown): void;
}

