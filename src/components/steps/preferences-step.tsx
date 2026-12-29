"use client";

import { useState } from "react";
import { submitPreferences } from "@/app/actions";
import type { JobPreferencesInput, Seniority } from "@/domain/preferences";
import {
  AVAILABILITY_LABELS, EMPLOYMENT_LABELS, SENIORITY_LABELS, toOptions, WORK_MODE_LABELS,
} from "../labels";
import { StepFooter } from "../step-footer";
import { TagInput } from "../tag-input";
import { Choices, Field, Select, TextInput, type Option } from "../ui";
import { useStep } from "../use-step";
import type { StepNavigation } from "./types";

export function PreferencesStep({
  initial,
  roleSuggestions,
  suggestedSeniority,
  countries,
  today,
  navigation,
}: {
  initial: JobPreferencesInput;
  roleSuggestions: string[];
  suggestedSeniority: Seniority | null;
  countries: Option[];
  today: string;
  navigation: StepNavigation;
}) {
  const [form, setForm] = useState(initial);
  const { submit, pending, message, errors } = useStep(navigation.nextHref);
  const set = (change: Partial<JobPreferencesInput>) => setForm((current) => ({ ...current, ...change }));
  const errorFor = (name: string) =>
    errors[name] ?? Object.entries(errors).find(([path]) => path.startsWith(`${name}.`))?.[1];
  const countryName = (code: string) => countries.find((c) => c.value === code)?.label ?? code;

  return (
    <form
      noValidate
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        submit(() => submitPreferences(form));
      }}
    >
      <TagInput
        label="Hangi roller?"
        hint="İlanlarda geçen adıyla yaz, örneğin Backend Engineer."
        error={errorFor("roles")}
        values={form.roles}
        suggestions={roleSuggestions}
        onChange={(roles) => set({ roles })}
      />
      <Choices
        legend="Hangi seviyeler?"
        hint={suggestedSeniority ? "Deneyim tarihlerine göre bir öneri işaretledik, değiştirebilirsin." : undefined}
        multiple
        error={errorFor("seniorities")}
        options={toOptions(SENIORITY_LABELS)}
        selected={form.seniorities}
        onChange={(v) => set({ seniorities: v as JobPreferencesInput["seniorities"] })}
      />
      <Choices
        legend="Çalışma şekli"
        multiple
        error={errorFor("workModes")}
        options={toOptions(WORK_MODE_LABELS)}
        selected={form.workModes}
        onChange={(v) => set({ workModes: v as JobPreferencesInput["workModes"] })}
      />
      <Choices
        legend="Çalışma türü"
        multiple
        error={errorFor("employmentTypes")}
        options={toOptions(EMPLOYMENT_LABELS)}
        selected={form.employmentTypes}
        onChange={(v) => set({ employmentTypes: v as JobPreferencesInput["employmentTypes"] })}
      />
      <div className="flex flex-col gap-4">
        <Field
          label="Nerede çalışmak istiyorsun?"
          hint="Uzaktan çalışacaksan şirketin bulunabileceği ülkeleri seç."
          error={errorFor("countries")}
        >
          <Select
            value=""
            onChange={(e) =>
              e.target.value && set({ countries: [...form.countries, { code: e.target.value, cities: [] }] })
            }
          >
            <option value="">Ülke ekle</option>
            {countries
              .filter((c) => !form.countries.some((chosen) => chosen.code === c.value))
              .map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
          </Select>
        </Field>
        {form.countries.map((country) => (
          <div key={country.code} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold">{countryName(country.code)}</h3>
              <button
                type="button"
                aria-label={`${countryName(country.code)}: kaldır`}
                className="min-h-11 cursor-pointer px-1 font-medium text-accent underline underline-offset-4"
                onClick={() => set({ countries: form.countries.filter((c) => c.code !== country.code) })}
              >
                Kaldır
              </button>
            </div>
            <TagInput
              label="Şehirler (isteğe bağlı)"
              hint="Boş bırakırsan ülkenin tamamı aranır."
              values={country.cities}
              onChange={(cities) =>
                set({ countries: form.countries.map((c) => (c.code === country.code ? { ...c, cities } : c)) })
              }
            />
          </div>
        ))}
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={form.openToRelocation}
            onChange={(e) => set({ openToRelocation: e.target.checked })}
          />
          İş için taşınabilirim
        </label>
      </div>
      <div className="flex flex-col gap-4">
        <Choices
          legend="Ne zaman başlayabilirsin?"
          options={toOptions(AVAILABILITY_LABELS)}
          selected={[form.availability]}
          onChange={([v]) => set({ availability: v as JobPreferencesInput["availability"] })}
        />
        {form.availability === "notice" && (
          <Field label="Kaç hafta sonra?" error={errors.noticeWeeks}>
            <TextInput
              type="number"
              inputMode="numeric"
              min={1}
              max={52}
              value={form.noticeWeeks ?? ""}
              onChange={(e) => set({ noticeWeeks: e.target.value === "" ? null : Number(e.target.value) })}
            />
          </Field>
        )}
        {form.availability === "date" && (
          <Field label="Hangi tarihte?" error={errors.availableFrom}>
            <TextInput
              type="date"
              min={today}
              value={form.availableFrom ?? ""}
              onChange={(e) => set({ availableFrom: e.target.value || null })}
            />
          </Field>
        )}
      </div>
      <StepFooter backHref={navigation.backHref} message={message} pending={pending} label={navigation.submitLabel} />
    </form>
  );
}
