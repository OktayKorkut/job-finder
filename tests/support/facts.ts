import { baseGroupKey, type Fact, type FactDraft, type FactKind, type FactStatus, type FactValue } from "@/domain/facts";
import type { Profile } from "@/domain/profile";

const DEFAULTS: { [K in FactKind]: FactValue<K> } = {
  full_name: { text: "Deniz Örnek" },
  email: { text: "deniz@example.com" },
  phone: { text: "+90 555 000 00 00" },
  location: { text: "İzmir" },
  linkedin: { text: "https://www.linkedin.com/in/deniz" },
  github: { text: "https://github.com/deniz" },
  website: { text: "https://deniz.example.com" },
  experience: { title: "Developer", company: "Acme", startDate: "2022-01", endDate: "2023-12", current: false, description: "" },
  education: { school: "Örnek Üniversitesi", degree: "Lisans", field: "", startDate: "", endDate: "", gpa: "", shareGpa: false },
  skill: { name: "Go", usage: "" },
  language: { name: "İngilizce", level: "", statedLevel: "" },
  project: { name: "Takvim", description: "", url: "", role: "", teamwork: "" },
};

export function draft<K extends FactKind>(kind: K, value: Partial<FactValue<K>> = {}): Extract<FactDraft, { kind: K }> {
  return { kind, value: { ...DEFAULTS[kind], ...value } } as unknown as Extract<FactDraft, { kind: K }>;
}

let counter = 0;
export function fact(from: FactDraft, status: FactStatus = "suggested", groupKey = baseGroupKey(from)): Fact {
  return { ...from, id: `fact-${++counter}`, groupKey, status, sourceIds: [] };
}

export function profile(change: Partial<Profile> = {}): Profile {
  return {
    onboardingStep: "cv",
    onboardingCompleted: false,
    submissionMode: "batch_approval",
    sources: [],
    facts: [],
    preferences: null,
    countries: [],
    ...change,
  };
}
