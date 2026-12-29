import { z } from "zod";
import { countryCodeSchema, countryRule, SALARY_BASES, SALARY_PERIODS } from "./countries";
import type { Fact } from "./facts";

export const SENIORITIES = ["intern", "junior", "mid", "senior", "lead"] as const;
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "internship"] as const;
export const AVAILABILITIES = ["", "immediately", "notice", "date"] as const;
export const WORK_AUTHORIZATIONS = ["citizen", "permit", "sponsorship"] as const;
export const SUBMISSION_MODES = ["batch_approval", "automatic"] as const;

export type Seniority = (typeof SENIORITIES)[number];
export type SubmissionMode = (typeof SUBMISSION_MODES)[number];

const uniqueList = <T extends z.ZodType<string>>(item: T, min: number, max: number, message: string) =>
  z
    .array(item)
    .min(min, message)
    .max(max, `En fazla ${max} seçim yapabilirsin.`)
    .transform((items) => [...new Map(items.map((i) => [i.toLocaleLowerCase("tr"), i])).values()]);

const isRealDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

export const jobPreferencesSchema = z
  .object({
    roles: uniqueList(z.string().trim().min(2, "Rol adı çok kısa.").max(80), 1, 15, "En az bir rol ekle."),
    seniorities: uniqueList(z.enum(SENIORITIES), 1, 5, "En az bir seviye seç."),
    workModes: uniqueList(z.enum(WORK_MODES), 1, 3, "En az bir çalışma şekli seç."),
    employmentTypes: uniqueList(z.enum(EMPLOYMENT_TYPES), 1, 4, "En az bir çalışma türü seç."),
    openToRelocation: z.boolean(),
    availability: z.enum(AVAILABILITIES),
    noticeWeeks: z.number().int().min(1, "En az 1 hafta yaz.").max(52, "En fazla 52 hafta yazabilirsin.").nullable(),
    availableFrom: z.string().refine(isRealDate, "Geçerli bir tarih seç.").nullable(),
    countries: z
      .array(
        z.object({
          code: countryCodeSchema,
          cities: uniqueList(z.string().trim().min(1).max(80), 0, 20, ""),
        }),
      )
      .min(1, "En az bir ülke seç.")
      .max(20, "En fazla 20 ülke seçebilirsin.")
      .refine((list) => new Set(list.map((c) => c.code)).size === list.length, "Aynı ülke iki kez seçilmiş."),
  })
  .refine((p) => p.availability !== "notice" || p.noticeWeeks !== null, {
    message: "Kaç hafta sonra başlayabileceğini yaz.",
    path: ["noticeWeeks"],
  })
  .refine((p) => p.availability !== "date" || p.availableFrom !== null, {
    message: "Başlayabileceğin tarihi seç.",
    path: ["availableFrom"],
  })
  .transform((p) => ({
    ...p,
    noticeWeeks: p.availability === "notice" ? p.noticeWeeks : null,
    availableFrom: p.availability === "date" ? p.availableFrom : null,
  }));

export type JobPreferencesInput = z.input<typeof jobPreferencesSchema>;
export type JobPreferences = z.output<typeof jobPreferencesSchema>;

export const countryDetailsSchema = z
  .object({
    code: countryCodeSchema,
    workAuthorization: z.enum(WORK_AUTHORIZATIONS, "Çalışma izni durumunu seç."),
    permitType: z.string().trim().max(120),
    salaryMin: z
      .number("Tutarı rakamla yaz.")
      .int("Tutarı tam sayı olarak yaz.")
      .positive("Tutar sıfırdan büyük olmalı.")
      .max(1_000_000_000, "Tutar çok büyük.")
      .nullable(),
    salaryCurrency: z.string().regex(/^$|^[A-Z]{3}$/, "Para birimi seç."),
    salaryPeriod: z.enum(SALARY_PERIODS),
    salaryBasis: z.enum(SALARY_BASES),
    answers: z.record(z.string(), z.string()),
  })
  .refine((c) => c.salaryMin === null || c.salaryCurrency !== "", {
    message: "Para birimi seç.",
    path: ["salaryCurrency"],
  })
  .superRefine((c, ctx) => {
    const questions = countryRule(c.code).questions;
    for (const [key, value] of Object.entries(c.answers)) {
      const question = questions.find((q) => q.key === key);
      if (value !== "" && !question?.options.some((o) => o.value === value)) {
        ctx.addIssue({ code: "custom", message: "Listeden bir cevap seç.", path: ["answers", key] });
      }
    }
  })
  .transform((c) => ({
    ...c,
    permitType: c.workAuthorization === "permit" ? c.permitType : "",
    answers: Object.fromEntries(Object.entries(c.answers).filter(([, value]) => value !== "")),
  }));

export const countryDetailsListSchema = z.array(countryDetailsSchema).min(1).max(20);
export type CountryDetailsInput = z.input<typeof countryDetailsSchema>;
export type CountryDetails = z.output<typeof countryDetailsSchema>;

export interface TargetCountry {
  code: string;
  cities: string[];
  /** Null until the user has answered the country step. */
  details: CountryDetails | null;
}

/** Counts worked months once even when jobs overlap; returns null when no dates are known. */
export function experienceMonths(facts: readonly Fact[], now: Date): number | null {
  const nowMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const months = new Set<number>();
  for (const fact of facts) {
    if (fact.kind !== "experience" || fact.status === "rejected") continue;
    const start = toMonth(fact.value.startDate, 0);
    const end = fact.value.current ? nowMonth : toMonth(fact.value.endDate, 11);
    if (start === null || end === null) continue;
    for (let m = start; m <= Math.min(end, nowMonth); m++) months.add(m);
  }
  return months.size === 0 ? null : months.size;
}

function toMonth(value: string, fallbackMonth: number): number | null {
  if (!value) return null;
  const [year, month] = value.split("-").map(Number);
  return year * 12 + (month ? month - 1 : fallbackMonth);
}

/** A starting point the user confirms, never saved on its own. */
export function suggestSeniority(months: number | null): Seniority | null {
  if (months === null) return null;
  if (months < 24) return "junior";
  if (months < 60) return "mid";
  return "senior";
}
