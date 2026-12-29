"use client";

import { useState, useTransition } from "react";
import { saveFact } from "@/app/actions";
import type { FieldErrors } from "@/application/result";
import { LANGUAGE_LEVELS, type FactKind } from "@/domain/facts";
import { Button, Field, Notice, Select, TextArea, TextInput } from "./ui";

interface FieldSpec {
  name: string;
  label: string;
  hint?: string;
  type?: "text" | "email" | "tel" | "url" | "long" | "boolean" | "select";
  options?: { value: string; label: string }[];
  /** Hides the field when it cannot apply, such as an end date on a current job. */
  hiddenWhen?: (value: FormValue) => boolean;
}
type FormValue = Record<string, string | boolean>;

const DATE_HINT = "Örneğin 2024-09 veya 2024";
const START: FieldSpec = { name: "startDate", label: "Başlangıç", hint: DATE_HINT };
const END: FieldSpec = { name: "endDate", label: "Bitiş", hint: DATE_HINT };

const FIELDS: Record<FactKind, FieldSpec[]> = {
  full_name: [{ name: "text", label: "Ad soyad" }],
  email: [{ name: "text", label: "E-posta", type: "email" }],
  phone: [{ name: "text", label: "Telefon", hint: "Ülke koduyla, örneğin +90 5xx xxx xx xx", type: "tel" }],
  location: [{ name: "text", label: "Yaşadığın yer", hint: "Şehir ve ülke" }],
  linkedin: [{ name: "text", label: "LinkedIn adresi", type: "url" }],
  github: [{ name: "text", label: "GitHub adresi", type: "url" }],
  website: [{ name: "text", label: "Web sitesi", type: "url" }],
  experience: [
    { name: "title", label: "Unvan" },
    { name: "company", label: "Şirket" },
    START,
    { ...END, hiddenWhen: (v) => v.current === true },
    { name: "current", label: "Hâlâ burada çalışıyorum", type: "boolean" },
    { name: "description", label: "Ne yaptın?", type: "long" },
  ],
  education: [
    { name: "school", label: "Okul" },
    { name: "field", label: "Bölüm" },
    { name: "degree", label: "Derece", hint: "Örneğin lisans veya yüksek lisans" },
    START,
    END,
    { name: "gpa", label: "Not ortalaması (isteğe bağlı)" },
    { name: "shareGpa", label: "Ortalamam başvurularda paylaşılsın", type: "boolean", hiddenWhen: (v) => !v.gpa },
  ],
  skill: [
    { name: "name", label: "Beceri" },
    {
      name: "usage",
      label: "Nerede kullandın? (isteğe bağlı)",
      hint: "Boş kalırsa bu beceri CV'nde deneyim gibi anlatılmaz.",
      type: "long",
    },
  ],
  language: [
    { name: "name", label: "Dil" },
    {
      name: "level",
      label: "Seviye",
      hint: "A1 başlangıç, B2 iş ortamında rahat, C2 ana dile yakın",
      type: "select",
      options: LANGUAGE_LEVELS.map((level) => ({
        value: level,
        label: level === "" ? "Seç" : level === "native" ? "Ana dil" : level,
      })),
    },
  ],
  project: [
    { name: "name", label: "Proje" },
    { name: "role", label: "Rolün (isteğe bağlı)" },
    {
      name: "teamwork",
      label: "Nasıl yaptın?",
      type: "select",
      options: [
        { value: "", label: "Belirtme" },
        { value: "solo", label: "Tek başıma" },
        { value: "team", label: "Ekiple" },
      ],
    },
    { name: "url", label: "Bağlantı (isteğe bağlı)", type: "url" },
    { name: "description", label: "Kısa açıklama", type: "long" },
  ],
};

function emptyValue(kind: FactKind): FormValue {
  const value: FormValue = {};
  for (const field of FIELDS[kind]) value[field.name] = field.type === "boolean" ? false : "";
  if (kind === "language") value.statedLevel = "";
  return value;
}

export function FactForm({
  kind,
  fact,
  onClose,
}: {
  kind: FactKind;
  fact: { id: string; value: object } | null;
  onClose: (saved: boolean) => void;
}) {
  const [value, setValue] = useState<FormValue>({ ...emptyValue(kind), ...fact?.value });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const set = (name: string, next: string | boolean) => setValue((current) => ({ ...current, [name]: next }));

  return (
    <form
      noValidate
      className="flex flex-col gap-4 rounded-lg border border-accent bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrors({});
        setMessage("");
        const cleaned = value.current === true ? { ...value, endDate: "" } : value;
        startTransition(async () => {
          const result = await saveFact({ id: fact?.id ?? null, kind, value: cleaned });
          if (result.ok) return onClose(true);
          setErrors(result.fieldErrors ?? {});
          if (!result.fieldErrors) setMessage(result.message);
        });
      }}
    >
      {FIELDS[kind]
        .filter((field) => !field.hiddenWhen?.(value))
        .map((field) =>
          field.type === "boolean" ? (
            <label key={field.name} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={value[field.name] === true}
                onChange={(e) => set(field.name, e.target.checked)}
              />
              {field.label}
            </label>
          ) : (
            <Field key={field.name} label={field.label} hint={field.hint} error={errors[field.name]}>
              {field.type === "long" ? (
                <TextArea value={String(value[field.name])} onChange={(e) => set(field.name, e.target.value)} />
              ) : field.type === "select" ? (
                <Select value={String(value[field.name])} onChange={(e) => set(field.name, e.target.value)}>
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <TextInput
                  type={field.type ?? "text"}
                  value={String(value[field.name])}
                  onChange={(e) => set(field.name, e.target.value)}
                />
              )}
            </Field>
          ),
        )}
      {message && <Notice tone="danger">{message}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" pending={pending} pendingLabel="Kaydediliyor…">
          Kaydet
        </Button>
        <Button variant="secondary" onClick={() => onClose(false)}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
