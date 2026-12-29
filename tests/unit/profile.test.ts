import { describe, expect, it } from "vitest";
import {
  countryDetailsSchema, experienceMonths, jobPreferencesSchema, suggestSeniority, type JobPreferencesInput,
} from "@/domain/preferences";
import { furthestStep, missingBeforeApplying, missingBeforeSearch } from "@/domain/profile";
import { decideReview, groupForReview } from "@/domain/review";
import { draft, fact, profile } from "../support/facts";

const preferences: JobPreferencesInput = {
  roles: ["Backend Engineer", "backend engineer"],
  seniorities: ["mid"],
  workModes: ["remote"],
  employmentTypes: ["full_time"],
  openToRelocation: false,
  availability: "immediately",
  noticeWeeks: 4,
  availableFrom: null,
  countries: [{ code: "TR", cities: [] }],
};
const details = {
  code: "TR", workAuthorization: "citizen" as const, permitType: "Mavi Kart", salaryMin: null, salaryCurrency: "TRY",
  salaryPeriod: "month" as const, salaryBasis: "net" as const, answers: { military_service: "" },
};

describe("preferences", () => {
  it("removes repeated roles and answers that no longer apply", () => {
    expect(jobPreferencesSchema.parse(preferences)).toMatchObject({ roles: ["backend engineer"], noticeWeeks: null });
  });
  it("needs the number of weeks and a real date", () => {
    const fails = (change: Partial<JobPreferencesInput>) =>
      !jobPreferencesSchema.safeParse({ ...preferences, ...change }).success;
    expect(fails({ availability: "notice", noticeWeeks: null })).toBe(true);
    expect(fails({ availability: "date", availableFrom: "2027-02-30" })).toBe(true);
    expect(fails({ availability: "date", availableFrom: "2027-02-28" })).toBe(false);
  });
  it("accepts only the country's own questions and drops empty answers", () => {
    expect(countryDetailsSchema.parse(details)).toMatchObject({ permitType: "", answers: {} });
    expect(countryDetailsSchema.safeParse({ ...details, answers: { military_service: "maybe" } }).success).toBe(false);
    expect(
      countryDetailsSchema.safeParse({ ...details, code: "DE", answers: { military_service: "exempt" } }).success,
    ).toBe(false);
  });
});

describe("experience", () => {
  const now = new Date("2026-01-15T00:00:00Z");
  it("counts overlapping jobs once and leaves undated ones out", () => {
    const facts = [
      fact(draft("experience", { startDate: "2024-01", endDate: "2024-12" })),
      fact(draft("experience", { company: "Beta", startDate: "2024-07", endDate: "", current: true })),
      fact(draft("experience", { company: "Gama", startDate: "", endDate: "" })),
    ];
    expect(experienceMonths(facts, now)).toBe(25);
  });
  it("suggests nothing when no date is known", () => {
    expect(suggestSeniority(experienceMonths([], now))).toBeNull();
  });
});

describe("completeness", () => {
  it("asks for authorization of every country before the search", () => {
    const parsed = jobPreferencesSchema.parse(preferences);
    const open = profile({ preferences: parsed, countries: [{ code: "TR", cities: [], details: null }] });
    expect(missingBeforeSearch(open).map((m) => m.step)).toEqual(["countries"]);
    const answered = { ...open, countries: [{ code: "TR", cities: [], details: countryDetailsSchema.parse(details) }] };
    expect(missingBeforeSearch(answered)).toEqual([]);
  });
  it("notices a missing field of study and language level", () => {
    const messages = missingBeforeApplying(
      profile({ facts: [fact(draft("education"), "confirmed"), fact(draft("language"), "confirmed")] }),
    ).map((m) => m.message);
    expect(messages).toContain("Bölüm: Örnek Üniversitesi");
    expect(messages).toContain("Dil seviyesi: İngilizce");
  });
  it("never moves progress backwards", () => {
    expect(furthestStep("review", "cv")).toBe("review");
  });
});

describe("review", () => {
  const a = fact(draft("experience"));
  const b = fact(draft("experience", { title: "Team Lead" }));
  const skill = fact(draft("skill"));

  it("preselects agreed facts and leaves contradictions to the user", () => {
    const groups = groupForReview([a, b, skill, fact(draft("project"), "rejected")]);
    expect(groups.map((g) => g.defaultId)).toEqual([null, skill.id]);
  });
  it("rejects what was shown and not selected", () => {
    expect(decideReview([a, b, skill], [a.id, b.id], [b.id])).toEqual({ ok: true, confirm: [b.id], reject: [a.id] });
  });
  it("refuses two variants of one thing and unknown facts", () => {
    expect(decideReview([a, b], [a.id, b.id], [a.id, b.id]).ok).toBe(false);
    expect(decideReview([a], [a.id, "gone"], [a.id]).ok).toBe(false);
  });
});
