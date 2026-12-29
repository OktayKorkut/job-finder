import { beforeEach, describe, expect, it, vi } from "vitest";
import { addLinks, factsFromRepositories } from "@/application/add-links";
import type { CodeRepository } from "@/application/ports";
import { UserFacingError } from "@/application/result";
import { draft, fact, profile } from "../support/facts";

const repo: CodeRepository = { name: "takvim", description: "Takvim", url: "https://github.com/deniz/takvim", language: "Go" };
const none = { github: "", linkedin: "", website: "" };

function setup() {
  return {
    profile: { load: vi.fn(async () => profile()) },
    sources: { create: vi.fn(), applyExtraction: vi.fn(), markFailed: vi.fn(), delete: vi.fn() },
    facts: { decide: vi.fn(), save: vi.fn(async () => "fact") },
    code: { publicRepositories: vi.fn(async () => [repo]) },
    logger: { error: vi.fn() },
    newId: () => "id",
  };
}

describe("addLinks", () => {
  let deps: ReturnType<typeof setup>;
  beforeEach(() => {
    deps = setup();
  });

  it("lets every field stay empty", async () => {
    expect((await addLinks(deps, none)).ok).toBe(true);
    expect(deps.facts.save).not.toHaveBeenCalled();
    expect(deps.code.publicRepositories).not.toHaveBeenCalled();
  });
  it.each(["deniz", "@deniz", "github.com/deniz", "https://www.github.com/deniz/"])("understands %s", async (github) => {
    expect((await addLinks(deps, { ...none, github })).ok).toBe(true);
    expect(deps.code.publicRepositories).toHaveBeenCalledWith("deniz");
  });
  it("cleans tracking parts from a LinkedIn address", async () => {
    await addLinks(deps, { ...none, linkedin: "linkedin.com/in/deniz?utm_source=share" });
    expect(deps.facts.save).toHaveBeenCalledWith(null, "linkedin", {
      kind: "linkedin",
      value: { text: "https://linkedin.com/in/deniz" },
    });
  });
  it("points at the wrong field and saves nothing", async () => {
    const result = await addLinks(deps, { ...none, github: "deniz", linkedin: "https://example.com/deniz" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { linkedin: expect.any(String) } });
    expect(deps.facts.save).not.toHaveBeenCalled();
  });
  it("stops using a link the user emptied", async () => {
    const fromCv = fact(draft("linkedin"));
    deps.profile.load.mockResolvedValue(profile({ facts: [fromCv] }));
    await addLinks(deps, none);
    expect(deps.facts.decide).toHaveBeenCalledWith([], [fromCv.id]);
  });
  it("records a failed import and tells the user why", async () => {
    deps.code.publicRepositories.mockRejectedValue(new UserFacingError("Hesap yok."));
    expect(await addLinks(deps, { ...none, github: "deniz" })).toMatchObject({ ok: false, message: "Hesap yok." });
    expect(deps.sources.markFailed).toHaveBeenCalledWith("id", "Hesap yok.");
  });
  it("retries a failed import and skips a finished one", async () => {
    const source = { id: "old", kind: "github", label: "Deniz", coverage: null, error: null, storagePath: null } as const;
    deps.profile.load.mockResolvedValue(profile({ sources: [{ ...source, status: "failed" }] }));
    await addLinks(deps, { ...none, github: "deniz" });
    expect(deps.sources.delete).toHaveBeenCalledWith("old");

    deps = setup();
    deps.profile.load.mockResolvedValue(profile({ sources: [{ ...source, status: "ready" }] }));
    await addLinks(deps, { ...none, github: "deniz" });
    expect(deps.code.publicRepositories).not.toHaveBeenCalled();
  });
});

it("turns repositories into projects and skills with evidence", () => {
  expect(factsFromRepositories([repo, { ...repo, name: "api" }])).toContainEqual({
    kind: "skill",
    value: { name: "Go", usage: "GitHub: takvim, api" },
  });
});
