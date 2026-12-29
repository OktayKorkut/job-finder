import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { UserFacingError } from "@/application/result";
import { PdfAndWordTextReader } from "@/infrastructure/extraction/document-text-reader";

const reader = new PdfAndWordTextReader();

it("reads a Word file", async () => {
  const bytes = new Uint8Array(readFileSync("tests/fixtures/fictional-cv.docx"));
  const text = await reader.read({ name: "cv.docx", format: "docx", bytes });
  expect(text).toContain("Deniz Örnek");
  expect(text).toContain("deniz@example.com");
});

it.each(["pdf", "docx"] as const)("explains a damaged %s", async (format) => {
  const bytes = new TextEncoder().encode("%PDF-1.7 broken");
  await expect(reader.read({ name: "cv", format, bytes })).rejects.toThrow(UserFacingError);
});
