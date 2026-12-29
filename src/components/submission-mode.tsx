"use client";

import { useState, useTransition } from "react";
import { changeSubmissionMode } from "@/app/actions";
import type { SubmissionMode } from "@/domain/preferences";
import { SUBMISSION_OPTIONS } from "./labels";
import { Choices } from "./ui";

/** Saves on selection and falls back to the stored value if that fails. */
export function SubmissionModeChoice({ initial }: { initial: SubmissionMode }) {
  const [mode, setMode] = useState<string>(initial);
  const [saved, setSaved] = useState<string>(initial);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <Choices
        legend="Başvurular nasıl gönderilsin?"
        error={error}
        options={SUBMISSION_OPTIONS}
        selected={[mode]}
        onChange={([next]) => {
          if (pending) return;
          setMode(next);
          setError("");
          setJustSaved(false);
          startTransition(async () => {
            const result = await changeSubmissionMode(next).catch(() => null);
            if (result?.ok) {
              setSaved(next);
              setJustSaved(true);
              return;
            }
            setMode(saved);
            setError(result?.message ?? "Kaydedilemedi. Tekrar dene.");
          });
        }}
      />
      <p role="status" className="text-sm text-muted">
        {pending ? "Kaydediliyor…" : justSaved ? "Kaydedildi" : ""}
      </p>
    </div>
  );
}
