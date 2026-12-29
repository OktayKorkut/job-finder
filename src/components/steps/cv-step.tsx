"use client";

import { useRef, useState, useTransition } from "react";
import { continueFromCv, removeSource, uploadCv } from "@/app/actions";
import { MAX_CV_BYTES } from "@/domain/limits";
import type { ProfileSource } from "@/domain/profile";
import { StepFooter } from "../step-footer";
import { Button, Notice } from "../ui";
import { useStep } from "../use-step";
import type { StepNavigation } from "./types";

export function CvStep({ sources, navigation }: { sources: ProfileSource[]; navigation: StepNavigation }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [uploading, startUpload] = useTransition();
  const [removing, startRemoval] = useTransition();
  const step = useStep(navigation.nextHref);
  const cvs = sources.filter((s) => s.kind === "cv");

  const upload = (files: FileList | null) => {
    if (!files?.length) return;
    const chosen = [...files];
    setError("");
    startUpload(async () => {
      for (const file of chosen) {
        if (file.size > MAX_CV_BYTES) {
          setError(`${file.name} 4 MB'tan büyük. Daha küçük bir dosya seç.`);
          continue;
        }
        const form = new FormData();
        form.set("file", file);
        const result = await uploadCv(form).catch(() => null);
        if (!result) setError("Yükleme tamamlanamadı. Bağlantını kontrol edip tekrar dene.");
        else if (!result.ok) setError(`${file.name}: ${result.message}`);
      }
    });
    if (input.current) input.current.value = "";
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted">
        Bilgilerin buradan doldurulur, sen yalnızca eksikleri tamamlarsın. Birden fazla CV&apos;n varsa hepsini yükle.
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept=".pdf,.docx"
        aria-label="CV dosyası"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => upload(e.target.files)}
      />
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-control bg-surface p-6">
        <Button
          variant={cvs.length ? "secondary" : "primary"}
          pending={uploading}
          pendingLabel="CV okunuyor…"
          onClick={() => input.current?.click()}
        >
          {cvs.length ? "Başka CV ekle" : "CV seç"}
        </Button>
        <p className="text-sm text-muted" role="status">
          {uploading ? "Bu işlem bir dakikayı bulabilir." : "PDF veya Word, en fazla 4 MB"}
        </p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      {cvs.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
          {cvs.map((cv) => (
            <li key={cv.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{cv.label}</p>
                <p className={`text-sm ${cv.status === "failed" ? "text-danger" : "text-muted"}`}>{describe(cv)}</p>
              </div>
              <Button
                variant="quiet"
                pending={removing}
                aria-label={`${cv.label} dosyasını sil`}
                onClick={() => startRemoval(async () => void (await removeSource(cv.id)))}
              >
                Sil
              </Button>
            </li>
          ))}
        </ul>
      )}
      <StepFooter
        backHref={navigation.backHref}
        message={step.message}
        pending={step.pending}
        disabled={uploading}
        label={cvs.length ? navigation.submitLabel : "CV yüklemeden devam et"}
        onSubmit={() => step.submit(continueFromCv)}
      />
    </div>
  );
}

function describe(cv: ProfileSource): string {
  if (cv.status === "failed") return cv.error ?? "Okunamadı.";
  if (cv.status === "processing") return "Okunuyor. Uzun sürdüyse sil ve tekrar yükle.";
  if (cv.coverage === "contact_only") return "Yalnızca iletişim bilgilerin okundu. Gerisini sonraki adımlarda eklersin.";
  return "Okundu";
}
