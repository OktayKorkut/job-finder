import type { Fact, FactDraft, FactKind } from "@/domain/facts";
import type {
  AVAILABILITIES, EMPLOYMENT_TYPES, SENIORITIES, SUBMISSION_MODES, WORK_AUTHORIZATIONS, WORK_MODES,
} from "@/domain/preferences";
import type { OnboardingStep, ProfileSource } from "@/domain/profile";
import type { Option } from "./ui";

type Labels<T extends readonly string[]> = Record<T[number], string>;

export const STEP_TITLES: Record<OnboardingStep, string> = {
  cv: "CV'ni yükle",
  sources: "Bağlantılarını ekle",
  review: "Bilgilerini kontrol et",
  preferences: "Nasıl bir iş arıyorsun?",
  countries: "Ülkelere göre ayrıntılar",
  summary: "Özet",
};

export const KIND_LABELS: Record<FactKind, string> = {
  full_name: "Ad soyad",
  email: "E-posta",
  phone: "Telefon",
  location: "Yaşadığın yer",
  linkedin: "LinkedIn",
  github: "GitHub",
  website: "Web sitesi",
  experience: "İş deneyimi",
  education: "Eğitim",
  skill: "Beceriler",
  language: "Diller",
  project: "Projeler",
};

/** Singular names for "add" buttons where the heading is plural. */
export const ADD_LABELS: Record<FactKind, string> = {
  ...KIND_LABELS,
  skill: "Beceri",
  language: "Dil",
  project: "Proje",
};

export const SENIORITY_LABELS: Labels<typeof SENIORITIES> = {
  intern: "Stajyer",
  junior: "Junior",
  mid: "Orta seviye",
  senior: "Senior",
  lead: "Lead",
};
export const WORK_MODE_LABELS: Labels<typeof WORK_MODES> = {
  remote: "Uzaktan",
  hybrid: "Hibrit",
  onsite: "Ofis",
};
export const EMPLOYMENT_LABELS: Labels<typeof EMPLOYMENT_TYPES> = {
  full_time: "Tam zamanlı",
  part_time: "Yarı zamanlı",
  contract: "Sözleşmeli",
  internship: "Staj",
};
export const AVAILABILITY_LABELS: Labels<typeof AVAILABILITIES> = {
  "": "Sonra belirtirim",
  immediately: "Hemen",
  notice: "Birkaç hafta sonra",
  date: "Belirli bir tarihte",
};
export const AUTHORIZATION_LABELS: Labels<typeof WORK_AUTHORIZATIONS> = {
  citizen: "Vatandaşıyım",
  permit: "Çalışma iznim var",
  sponsorship: "Vize desteği gerekiyor",
};
export const SUBMISSION_OPTIONS: (Option & { value: (typeof SUBMISSION_MODES)[number] })[] = [
  {
    value: "batch_approval",
    label: "Toplu onayımla gönder (önerilen)",
    hint: "Hazırlanan başvuruları listede görürsün, onayladıkların gider.",
  },
  {
    value: "automatic",
    label: "Otomatik gönder",
    hint: "Uygun başvurular sana sorulmadan gider. Cevabı bilinmeyen bir soru çıkarsa yine sana sorulur.",
  },
];

export const toOptions = (labels: Record<string, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export function factTitle(draft: FactDraft): string {
  switch (draft.kind) {
    case "experience":
      return `${draft.value.title}, ${draft.value.company}`;
    case "education":
      return draft.value.school;
    case "skill":
    case "language":
    case "project":
      return draft.value.name;
    default:
      return draft.value.text;
  }
}

export function factDetails(draft: FactDraft): string[] {
  const lines: string[] = [];
  switch (draft.kind) {
    case "experience":
      lines.push(formatPeriod(draft.value.startDate, draft.value.current ? "current" : draft.value.endDate));
      lines.push(draft.value.description);
      break;
    case "education":
      lines.push([draft.value.degree, draft.value.field].filter(Boolean).join(", "));
      if (!draft.value.field) lines.push("Bölüm belirtilmemiş");
      lines.push(formatPeriod(draft.value.startDate, draft.value.endDate));
      if (draft.value.gpa) {
        lines.push(`Ortalama ${draft.value.gpa} (${draft.value.shareGpa ? "başvurularda paylaşılır" : "paylaşılmaz"})`);
      }
      break;
    case "skill":
      lines.push(draft.value.usage);
      break;
    case "language":
      if (draft.value.level) lines.push(draft.value.level === "native" ? "Ana dil" : draft.value.level);
      else {
        const stated = draft.value.statedLevel;
        lines.push(stated ? `CV'de "${stated}" yazıyor, seviyeni seç` : "Seviye belirtilmemiş");
      }
      break;
    case "project":
      lines.push(draft.value.role, draft.value.description, draft.value.url);
      break;
  }
  return lines.filter(Boolean);
}

function formatPeriod(start: string, end: string): string {
  const from = formatMonth(start);
  const to = end === "current" ? "devam ediyor" : formatMonth(end);
  if (!from && !to) return "Tarih belirtilmemiş";
  return [from, to].filter(Boolean).join(" – ");
}

function formatMonth(value: string): string {
  const [year, month] = value.split("-");
  if (!month) return year;
  return new Date(Date.UTC(Number(year), Number(month) - 1)).toLocaleDateString("tr-TR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function originLabel(fact: Fact, sources: readonly ProfileSource[]): string {
  const names = sources
    .filter((s) => fact.sourceIds.includes(s.id))
    .map((s) => (s.kind === "github" ? `GitHub (${s.label})` : s.label));
  return names.length > 0 ? names.join(", ") : "Sen ekledin";
}
