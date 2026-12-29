import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { ClaudeCvExtractor, toFacts, type ExtractedCv } from "@/infrastructure/extraction/claude-extractor";
import { ContactOnlyCvExtractor } from "@/infrastructure/extraction/contact-extractor";
import { GithubPublicRepositories } from "@/infrastructure/github/public-repositories";

const TEXT = `Deniz Örnek
deniz@example.com | +90 555 000 00 00 | linkedin.com/in/deniz-ornek | github.com/deniz
Acme Yazılım, Developer, Ocak 2022 - 2020 - 2024
Go, İngilizce`;

const cv: ExtractedCv = {
  fullName: "Deniz Örnek", email: "deniz@example.com", phone: "+90 555 000 00 00", location: "Mars",
  linkedin: "https://linkedin.com/in/deniz-ornek", github: "http://www.github.com/deniz", website: "",
  experience: [{ title: "Developer", company: "Acme Yazılım", startDate: "2022-01", endDate: "Present", current: true, description: "" }],
  education: [], skills: [{ name: "Go", usage: "" }, { name: "Rust", usage: "" }],
  languages: [{ name: "İngilizce", level: "", statedLevel: "akıcı" }], projects: [],
};

describe("toFacts", () => {
  const facts = toFacts(cv, TEXT);
  it("drops anything the CV does not contain", () => {
    expect(facts.some((f) => f.kind === "location")).toBe(false);
    expect(facts.filter((f) => f.kind === "skill").map((f) => f.value)).toEqual([{ name: "Go", usage: "" }]);
  });
  it("keeps a job whose end date is not a date", () => {
    expect(facts.find((f) => f.kind === "experience")?.value).toMatchObject({ startDate: "2022-01", endDate: "", current: true });
  });
  it("normalizes the GitHub address", () => {
    expect(facts.find((f) => f.kind === "github")?.value).toEqual({ text: "https://github.com/deniz" });
  });
});

describe("ClaudeCvExtractor", () => {
  const answering = (response: object) => {
    const parse = vi.fn(async () => response);
    return { parse, extractor: new ClaudeCvExtractor({ beta: { messages: { parse } } } as unknown as Anthropic, "model") };
  };
  it("sends the CV as marked data", async () => {
    const { parse, extractor } = answering({ stop_reason: "end_turn", parsed_output: cv });
    expect((await extractor.extract(TEXT)).coverage).toBe("full");
    expect(parse).toHaveBeenCalledWith(expect.objectContaining({
      model: "model",
      messages: [{ role: "user", content: `<cv>\n${TEXT}\n</cv>` }],
    }));
  });
  it.each(["refusal", "max_tokens", "schema_enforcement_failed"])("does not use an answer that stopped with %s", async (stop_reason) => {
    await expect(answering({ stop_reason, parsed_output: cv }).extractor.extract(TEXT)).rejects.toThrow(stop_reason);
  });
});

it("reads contact details without a language model", async () => {
  const { coverage, facts } = await new ContactOnlyCvExtractor().extract(TEXT);
  expect(coverage).toBe("contact_only");
  expect(facts.map((f) => [f.kind, "text" in f.value && f.value.text])).toEqual([
    ["email", "deniz@example.com"],
    ["phone", "+90 555 000 00 00"],
    ["linkedin", "https://www.linkedin.com/in/deniz-ornek"],
    ["github", "https://github.com/deniz"],
  ]);
});

describe("GithubPublicRepositories", () => {
  const answer = (status: number, body: unknown) =>
    new GithubPublicRepositories(vi.fn(async () => new Response(JSON.stringify(body), { status })) as typeof fetch);
  const repo = { name: "a", description: null, html_url: "https://github.com/deniz/a", language: null, fork: false };

  it("leaves forks out", async () => {
    const repos = await answer(200, [repo, { ...repo, name: "b", fork: true }]).publicRepositories("deniz");
    expect(repos).toEqual([{ name: "a", description: "", url: repo.html_url, language: "" }]);
  });
  it("explains a missing account and a rate limit", async () => {
    await expect(answer(404, {}).publicRepositories("x")).rejects.toThrow("bulunamadı");
    await expect(answer(403, {}).publicRepositories("x")).rejects.toThrow("çok fazla istek");
  });
});
