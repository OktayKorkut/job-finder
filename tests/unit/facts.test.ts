import { describe, expect, it } from "vitest";
import { baseGroupKey, mergeFacts, parseFactDraft } from "@/domain/facts";
import { normalizeText } from "@/domain/text";
import { draft } from "../support/facts";

describe("normalizeText", () => {
  it("treats Turkish letters and accents as their plain form", () => {
    expect(normalizeText("IŞIK İnşaat")).toBe("isikinsaat");
    expect(normalizeText("Café")).toBe("cafe");
  });
  it("keeps C, C++ and C# apart", () => {
    expect(new Set(["C", "C++", "C#"].map(normalizeText)).size).toBe(3);
  });
});

describe("parseFactDraft", () => {
  it("accepts a LinkedIn profile and refuses other addresses", () => {
    expect(parseFactDraft("linkedin", { text: "https://www.linkedin.com/in/deniz-ornek/" }).success).toBe(true);
    expect(parseFactDraft("linkedin", { text: "https://linkedin.com/deniz" }).success).toBe(false);
  });
  it("refuses script links", () => {
    expect(parseFactDraft("website", { text: "javascript:alert(1)" }).success).toBe(false);
    expect(parseFactDraft("project", { ...draft("project").value, url: "data:text/html,x" }).success).toBe(false);
  });
  it("refuses an end before the start but allows the same year in different precision", () => {
    const job = draft("experience").value;
    expect(parseFactDraft("experience", { ...job, startDate: "2023-05", endDate: "2022" }).success).toBe(false);
    expect(parseFactDraft("experience", { ...job, startDate: "2023-05", endDate: "2023" }).success).toBe(true);
  });
});

describe("mergeFacts", () => {
  it("fills empty fields and keeps the more precise date", () => {
    const merged = mergeFacts(
      draft("experience", { startDate: "2022", description: "kısa" }),
      draft("experience", { startDate: "2022-03", description: "daha uzun açıklama" }),
    );
    expect(merged?.value).toMatchObject({ startDate: "2022-03", description: "daha uzun açıklama" });
  });
  it("returns null when two sources contradict each other", () => {
    expect(mergeFacts(draft("experience", { title: "Developer" }), draft("experience", { title: "Manager" }))).toBeNull();
    expect(mergeFacts(draft("language", { level: "B2" }), draft("language", { level: "C1" }))).toBeNull();
  });
  it("sees the same phone and address in different spellings", () => {
    expect(mergeFacts(draft("phone", { text: "+90 555 000 00 00" }), draft("phone", { text: "+905550000000" }))).not.toBeNull();
    expect(
      mergeFacts(draft("website", { text: "https://a.example/" }), draft("website", { text: "http://www.a.example" })),
    ).not.toBeNull();
  });
});

it("groups a language under one key in Turkish and English", () => {
  expect(baseGroupKey(draft("language", { name: "English" }))).toBe(baseGroupKey(draft("language", { name: "İngilizce" })));
});
