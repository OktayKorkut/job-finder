import type { CvExtraction, CvExtractor } from "@/application/ports";
import { parseFactDraft, type FactDraft, type SingleFactKind } from "@/domain/facts";

/**
 * Works without a language model: reads only what a pattern can recognise with
 * certainty, and leaves everything else for the user to enter.
 */
export class ContactOnlyCvExtractor implements CvExtractor {
  async extract(text: string): Promise<CvExtraction> {
    const candidates: [SingleFactKind, string | undefined][] = [
      ["email", text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0]],
      ["phone", findPhone(text)],
      ["linkedin", withScheme(text.match(/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%.-]+/i)?.[0], "www.")],
      ["github", withScheme(text.match(/github\.com\/[a-z\d-]+/i)?.[0], "")],
    ];
    const facts = candidates.flatMap(([kind, value]): FactDraft[] => {
      const parsed = value ? parseFactDraft(kind, { text: value }) : null;
      return parsed?.success ? [parsed.data] : [];
    });
    return { coverage: "contact_only", facts };
  }
}

function findPhone(text: string): string | undefined {
  // An international or 0-prefixed number; a year range such as "2020 - 2024" has too few digits.
  const matches = text.match(/(?:\+|\b0)\d[\d ().-]{7,18}\d/g) ?? [];
  return matches.find((m) => {
    const digits = m.replace(/\D/g, "").length;
    return digits >= 10 && digits <= 15;
  });
}

function withScheme(address: string | undefined, prefix: string): string | undefined {
  if (!address) return undefined;
  return /^linkedin/i.test(address) ? `https://${prefix}${address}` : `https://${address}`;
}
