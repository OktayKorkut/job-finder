import "server-only";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { CvFile, DocumentTextReader } from "@/application/ports";
import { UserFacingError } from "@/application/result";

const MAX_PAGES = 15;

export class PdfAndWordTextReader implements DocumentTextReader {
  async read(file: CvFile): Promise<string> {
    return file.format === "pdf" ? readPdf(file.bytes) : readDocx(file.bytes);
  }
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  let pdf;
  try {
    // The reader takes over the buffer it is given, so hand it a copy.
    pdf = await getDocumentProxy(bytes.slice());
  } catch (cause) {
    throw new UserFacingError("PDF açılamadı. Dosya bozuk veya parolalı olabilir.", { cause });
  }
  if (pdf.numPages > MAX_PAGES) throw new UserFacingError(`CV en fazla ${MAX_PAGES} sayfa olabilir.`);
  const { text } = await extractText(pdf, { mergePages: false });
  return text.join("\n\n");
}

async function readDocx(bytes: Uint8Array): Promise<string> {
  try {
    return (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
  } catch (cause) {
    throw new UserFacingError("Word dosyası açılamadı. PDF olarak kaydedip tekrar dene.", { cause });
  }
}
