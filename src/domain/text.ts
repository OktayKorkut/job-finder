/** Folds case, accents and punctuation so that two spellings of one name compare equal. */
export function normalizeText(value: string): string {
  return value
    .replace(/[ıİ]/g, "i")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]/gu, "");
}
