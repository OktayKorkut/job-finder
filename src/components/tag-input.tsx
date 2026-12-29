"use client";

import { useState } from "react";
import { Button, Field, TextInput } from "./ui";

/** A short list of free text entries, added with Enter, a comma or the button. */
export function TagInput({
  label,
  hint,
  error,
  values,
  suggestions = [],
  onChange,
}: {
  label: string;
  hint?: string;
  error?: string;
  values: string[];
  suggestions?: string[];
  onChange: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const has = (value: string) => values.some((v) => v.toLocaleLowerCase("tr") === value.toLocaleLowerCase("tr"));
  const add = (text: string) => {
    const added = text.split(",").map((v) => v.trim()).filter((v) => v && !has(v));
    if (added.length) onChange([...values, ...added]);
    setDraft("");
  };
  const open = suggestions.filter((s) => !has(s));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label={label} hint={hint} error={error}>
            <TextInput
              value={draft}
              enterKeyHint="done"
              onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
              onBlur={() => draft.trim() && add(draft)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                add(draft);
              }}
            />
          </Field>
        </div>
        <Button variant="secondary" onClick={() => add(draft)} className={error ? "mb-6.5" : ""}>
          Ekle
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value} className="flex min-h-11 items-center rounded-lg bg-accent-soft pl-3.5">
              <span className="wrap-anywhere">{value}</span>
              <button
                type="button"
                aria-label={`${value}: kaldır`}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-lg"
                onClick={() => onChange(values.filter((v) => v !== value))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Öneriler:</span>
          {open.map((s) => (
            <button
              key={s}
              type="button"
              className="min-h-11 cursor-pointer rounded-lg border border-dashed border-control px-3.5 hover:bg-accent-soft"
              onClick={() => add(s)}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
