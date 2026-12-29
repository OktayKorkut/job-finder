import { z } from "zod";
import { normalizeText } from "./text";

/**
 * A fact is one piece of profile information. It carries where it came from and
 * whether the user approved it; only confirmed facts may be used in applications.
 */
export const SINGLE_FACT_KINDS = [
  "full_name",
  "email",
  "phone",
  "location",
  "linkedin",
  "github",
  "website",
] as const;
export const LIST_FACT_KINDS = ["experience", "education", "skill", "language", "project"] as const;
export const FACT_KINDS = [...SINGLE_FACT_KINDS, ...LIST_FACT_KINDS] as const;

export type SingleFactKind = (typeof SINGLE_FACT_KINDS)[number];
export type ListFactKind = (typeof LIST_FACT_KINDS)[number];
export type FactKind = (typeof FACT_KINDS)[number];
export type FactStatus = "suggested" | "confirmed" | "rejected";

export const LANGUAGE_LEVELS = ["", "A1", "A2", "B1", "B2", "C1", "C2", "native"] as const;

const text = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter olabilir.`);
const required = (max: number) => text(max).min(1, "Bu alan boş olamaz.");
const partialDate = z
  .string()
  .trim()
  .regex(/^$|^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/, "Tarihi 2024 veya 2024-09 biçiminde yaz.");
const httpUrl = text(300).refine(isHttpUrl, "Adres https:// ile başlayan geçerli bir bağlantı olmalı.");

function isHttpUrl(value: string): boolean {
  if (value === "") return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const period = { startDate: partialDate, endDate: partialDate };
const endsAfterStart = (v: { startDate: string; endDate: string }) =>
  !v.startDate || !v.endDate || v.endDate.slice(0, v.startDate.length) >= v.startDate.slice(0, v.endDate.length);
const periodError = { message: "Bitiş tarihi başlangıçtan önce olamaz.", path: ["endDate"] };

export const FACT_SCHEMAS = {
  full_name: z.object({ text: required(120) }),
  email: z.object({ text: z.email("Geçerli bir e-posta adresi yaz.").max(200) }),
  phone: z.object({
    text: required(40).regex(/^\+?[\d\s().-]{7,}$/, "Geçerli bir telefon numarası yaz."),
  }),
  location: z.object({ text: required(120) }),
  linkedin: z.object({
    text: required(300).regex(
      /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^/\s?#]+\/?$/i,
      "Adres https://www.linkedin.com/in/kullanici-adi biçiminde olmalı.",
    ),
  }),
  github: z.object({
    text: required(300).regex(
      /^https:\/\/github\.com\/[a-z\d](?:-?[a-z\d]){0,38}\/?$/i,
      "Adres https://github.com/kullanici-adi biçiminde olmalı.",
    ),
  }),
  website: z.object({ text: httpUrl.min(1, "Bu alan boş olamaz.") }),
  experience: z
    .object({
      title: required(150),
      company: required(150),
      ...period,
      current: z.boolean(),
      description: text(4000),
    })
    .refine(endsAfterStart, periodError),
  education: z
    .object({
      school: required(200),
      degree: text(100),
      field: text(150),
      ...period,
      gpa: text(20),
      shareGpa: z.boolean(),
    })
    .refine(endsAfterStart, periodError),
  skill: z.object({ name: required(80), usage: text(500) }),
  language: z.object({ name: required(60), level: z.enum(LANGUAGE_LEVELS), statedLevel: text(80) }),
  project: z.object({
    name: required(150),
    description: text(2000),
    url: httpUrl,
    role: text(150),
    teamwork: z.enum(["", "solo", "team"]),
  }),
} satisfies Record<FactKind, z.ZodType>;

export type FactValue<K extends FactKind = FactKind> = z.infer<(typeof FACT_SCHEMAS)[K]>;
export type FactDraft = { [K in FactKind]: { kind: K; value: FactValue<K> } }[FactKind];
export type Fact = FactDraft & {
  id: string;
  groupKey: string;
  status: FactStatus;
  sourceIds: string[];
};

export function isSingleKind(kind: FactKind): kind is SingleFactKind {
  return (SINGLE_FACT_KINDS as readonly string[]).includes(kind);
}

export type ParsedFact = { success: true; data: FactDraft } | { success: false; error: z.ZodError };

export function parseFactDraft(kind: FactKind, value: unknown): ParsedFact {
  const parsed = FACT_SCHEMAS[kind].safeParse(value);
  if (!parsed.success) return { success: false, error: parsed.error };
  return { success: true, data: { kind, value: parsed.data } as FactDraft };
}

const LANGUAGE_ALIASES: Record<string, string> = {
  english: "ingilizce",
  turkish: "turkce",
  german: "almanca",
  deutsch: "almanca",
  french: "fransizca",
  spanish: "ispanyolca",
  italian: "italyanca",
  arabic: "arapca",
  russian: "rusca",
};

/** Two facts with the same group key describe the same real-world thing. */
export function baseGroupKey(draft: FactDraft): string {
  switch (draft.kind) {
    case "experience":
      return `${normalizeText(draft.value.company)}|${draft.value.startDate.slice(0, 4)}`;
    case "education":
      return normalizeText(draft.value.school);
    case "language": {
      const name = normalizeText(draft.value.name);
      return LANGUAGE_ALIASES[name] ?? name;
    }
    case "skill":
    case "project":
      // Names written only in symbols would normalize to nothing and collide.
      return normalizeText(draft.value.name) || draft.value.name;
    default:
      return draft.kind;
  }
}

/** Free text differs between two CVs without being a contradiction. */
const PROSE_FIELDS = new Set(["description", "usage", "statedLevel"]);

/**
 * Combines two versions of the same fact when they do not contradict each other:
 * an empty field takes the other side's value and the longer prose wins.
 * Returns null when the user has to choose.
 */
export function mergeFacts<D extends FactDraft>(a: D, b: FactDraft): D | null {
  if (a.kind !== b.kind) return null;
  const left = a.value as Record<string, string | boolean>;
  const right = b.value as Record<string, string | boolean>;
  const merged: Record<string, string | boolean> = {};
  for (const field of Object.keys(left)) {
    const x = left[field];
    const y = right[field];
    if (typeof x === "boolean" || typeof y === "boolean") {
      if (field === "current" && x !== y) return null;
      merged[field] = Boolean(x || y);
    } else if (PROSE_FIELDS.has(field)) {
      merged[field] = y.length > x.length ? y : x;
    } else if (x === "" || y === "") {
      merged[field] = x || y;
    } else if (sameField(a.kind, field, x, y)) {
      // Keep the more precise date ("2024-09" over "2024").
      merged[field] = y.length > x.length && field.endsWith("Date") ? y : x;
    } else {
      return null;
    }
  }
  return { ...a, value: merged } as D;
}

function sameField(kind: FactKind, field: string, x: string, y: string): boolean {
  if (kind === "language" && field === "name") return true; // Same group, so an alias at most.
  if (field.endsWith("Date")) return x.startsWith(y) || y.startsWith(x);
  if (kind === "phone") return x.replace(/\D/g, "") === y.replace(/\D/g, "");
  if (field === "url" || ["linkedin", "github", "website"].includes(kind)) return sameUrl(x, y);
  return normalizeText(x) === normalizeText(y);
}

function sameUrl(x: string, y: string): boolean {
  const strip = (url: string) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
  return strip(x) === strip(y);
}
