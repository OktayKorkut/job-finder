import { planExtraction } from "@/domain/extraction-plan";
import { MAX_CV_BYTES, MAX_CVS } from "@/domain/limits";
import type {
  CvExtractor, CvFile, CvFileStore, CvFormat, DocumentTextReader, Logger, ProfileReader, SourceStore,
} from "./ports";
import { done, fail, UserFacingError, type Result } from "./result";

const MIN_TEXT_LENGTH = 80;
const MAX_TEXT_LENGTH = 60_000;

interface Dependencies {
  profile: ProfileReader;
  sources: SourceStore;
  files: CvFileStore;
  documents: DocumentTextReader;
  extractor: CvExtractor;
  logger: Logger;
  newId: () => string;
}

export async function addCv(deps: Dependencies, name: string, bytes: Uint8Array): Promise<Result> {
  if (bytes.length === 0) return fail("Dosya boş görünüyor. Başka bir dosya seç.");
  if (bytes.length > MAX_CV_BYTES) return fail("Dosya 4 MB'tan büyük. Daha küçük bir dosya seç.");
  const format = detectFormat(bytes);
  if (!format) return fail("Yalnızca PDF veya Word (.docx) dosyası yükleyebilirsin.");
  const cvCount = (await deps.profile.load()).sources.filter((s) => s.kind === "cv").length;
  if (cvCount >= MAX_CVS) return fail(`En fazla ${MAX_CVS} CV yükleyebilirsin. Önce birini sil.`);

  const file: CvFile = { name: name.trim().slice(0, 200) || `cv.${format}`, format, bytes };
  const id = deps.newId();
  const storagePath = await deps.files.upload(id, file);
  try {
    await deps.sources.create({ id, kind: "cv", label: file.name, storagePath });
  } catch (error) {
    await deps.files.remove([storagePath]); // Otherwise the file would be left with no record of it.
    throw error;
  }

  try {
    const text = (await deps.documents.read(file)).trim();
    if (text.length < MIN_TEXT_LENGTH) {
      throw new UserFacingError("Dosyada okunabilir yazı bulunamadı. Taranmış bir görselse metin içeren sürümünü yükle.");
    }
    if (text.length > MAX_TEXT_LENGTH) throw new UserFacingError("Bu dosya bir CV için çok uzun.");
    const { coverage, facts } = await deps.extractor.extract(text);
    // Reload: another CV may have finished while this one was being read.
    const { facts: existing } = await deps.profile.load();
    await deps.sources.applyExtraction(id, coverage, planExtraction(existing, facts));
    return done;
  } catch (error) {
    const message =
      error instanceof UserFacingError ? error.message : "CV okunamadı. Tekrar dene veya bilgilerini elle gir.";
    if (!(error instanceof UserFacingError)) deps.logger.error("CV extraction failed", error);
    await deps.sources.markFailed(id, message);
    return fail(message);
  }
}

/** Looks at the content, because a file name or browser-sent type can say anything. */
function detectFormat(bytes: Uint8Array): CvFormat | null {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "pdf";
  if (starts(0x50, 0x4b, 0x03, 0x04)) return "docx";
  return null;
}
