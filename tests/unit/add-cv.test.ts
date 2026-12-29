import { beforeEach, describe, expect, it, vi } from "vitest";
import { addCv } from "@/application/add-cv";
import { UserFacingError } from "@/application/result";
import { MAX_CV_BYTES, MAX_CVS } from "@/domain/limits";
import { draft, profile } from "../support/facts";

const PDF = new TextEncoder().encode("%PDF-1.7 content");
const LONG_TEXT = "Deniz Örnek ".repeat(20);

function setup() {
  return {
    profile: { load: vi.fn(async () => profile()) },
    sources: { create: vi.fn(), applyExtraction: vi.fn(), markFailed: vi.fn(), delete: vi.fn() },
    files: { upload: vi.fn(async () => "user/id.pdf"), remove: vi.fn() },
    documents: { read: vi.fn(async () => LONG_TEXT) },
    extractor: { extract: vi.fn(async () => ({ coverage: "full" as const, facts: [draft("full_name")] })) },
    logger: { error: vi.fn() },
    newId: () => "id",
  };
}

describe("addCv", () => {
  let deps: ReturnType<typeof setup>;
  beforeEach(() => {
    deps = setup();
  });

  it("stores the file, reads it and saves the suggestions", async () => {
    expect((await addCv(deps, "cv.pdf", PDF)).ok).toBe(true);
    expect(deps.sources.applyExtraction).toHaveBeenCalledWith("id", "full", expect.objectContaining({
      inserts: [expect.objectContaining({ groupKey: "full_name" })],
    }));
  });
  it("judges a file by its content and size before storing it", async () => {
    expect((await addCv(deps, "cv.pdf", new TextEncoder().encode("MZ program"))).ok).toBe(false);
    expect((await addCv(deps, "cv.pdf", new Uint8Array())).ok).toBe(false);
    expect((await addCv(deps, "cv.pdf", new Uint8Array(MAX_CV_BYTES + 1))).ok).toBe(false);
    expect(deps.files.upload).not.toHaveBeenCalled();
  });
  it("stops at the CV limit", async () => {
    const cv = { id: "x", kind: "cv", label: "a", status: "ready", coverage: "full", error: null, storagePath: "p" } as const;
    deps.profile.load.mockResolvedValue(profile({ sources: Array(MAX_CVS).fill(cv) }));
    expect((await addCv(deps, "cv.pdf", PDF)).ok).toBe(false);
  });
  it("removes the file when its record cannot be created", async () => {
    deps.sources.create.mockRejectedValue(new Error("db"));
    await expect(addCv(deps, "cv.pdf", PDF)).rejects.toThrow("db");
    expect(deps.files.remove).toHaveBeenCalledWith(["user/id.pdf"]);
  });
  it("explains a scanned CV", async () => {
    deps.documents.read.mockResolvedValue("  ");
    const result = await addCv(deps, "cv.pdf", PDF);
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("okunabilir yazı") });
    expect(deps.sources.markFailed).toHaveBeenCalledOnce();
  });
  it("hides technical errors from the user and logs them", async () => {
    deps.extractor.extract.mockRejectedValue(new Error("529 overloaded"));
    const result = await addCv(deps, "cv.pdf", PDF);
    expect(result).toMatchObject({ ok: false, message: expect.not.stringContaining("529") });
    expect(deps.logger.error).toHaveBeenCalledOnce();
  });
  it("passes on messages written for the user", async () => {
    deps.documents.read.mockRejectedValue(new UserFacingError("Parolalı dosya."));
    expect(await addCv(deps, "cv.pdf", PDF)).toMatchObject({ ok: false, message: "Parolalı dosya." });
    expect(deps.logger.error).not.toHaveBeenCalled();
  });
});
