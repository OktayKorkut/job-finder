"use client";

import { useState } from "react";
import { submitCountries } from "@/app/actions";
import type { CountryQuestion } from "@/domain/countries";
import type { CountryDetailsInput } from "@/domain/preferences";
import { AUTHORIZATION_LABELS, toOptions } from "../labels";
import { StepFooter } from "../step-footer";
import { Choices, Field, Select, TextInput, type Option } from "../ui";
import { useStep } from "../use-step";
import type { StepNavigation } from "./types";

/** Work authorization has no default: a wrong answer would be sent to employers. */
export type CountryForm = Omit<CountryDetailsInput, "workAuthorization"> & {
  workAuthorization: CountryDetailsInput["workAuthorization"] | null;
};

export interface CountryItem {
  name: string;
  questions: CountryQuestion[];
  initial: CountryForm;
}

export function CountriesStep({
  items,
  currencies,
  navigation,
}: {
  items: CountryItem[];
  currencies: Option[];
  navigation: StepNavigation;
}) {
  const [forms, setForms] = useState(items.map((item) => item.initial));
  const { submit, pending, message, errors } = useStep(navigation.nextHref);
  const set = (index: number, change: Partial<CountryForm>) =>
    setForms((current) => current.map((form, i) => (i === index ? { ...form, ...change } : form)));

  return (
    <form
      noValidate
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        // The server reports an unanswered authorization next to its question.
        submit(() => submitCountries(forms as CountryDetailsInput[]));
      }}
    >
      <p className="text-muted">Bunları bir kez cevaplarsın, o ülkedeki bütün başvurularda kullanılır.</p>
      {items.map((item, i) => {
        const form = forms[i];
        const error = (name: string) => errors[`${i}.${name}`];
        return (
          <section key={form.code} className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-5">
            <h2 className="text-lg font-semibold">{item.name}</h2>
            <Choices
              legend="Çalışma iznin var mı?"
              hint="Vize desteği gerekiyorsa bunu sağlamayan ilanlar elenir."
              error={error("workAuthorization")}
              options={toOptions(AUTHORIZATION_LABELS)}
              selected={form.workAuthorization ? [form.workAuthorization] : []}
              onChange={([v]) => set(i, { workAuthorization: v as CountryForm["workAuthorization"] })}
            />
            {form.workAuthorization === "permit" && (
              <Field label="İznin türü (isteğe bağlı)" hint="Örneğin Mavi Kart" error={error("permitType")}>
                <TextInput value={form.permitType} onChange={(e) => set(i, { permitType: e.target.value })} />
              </Field>
            )}
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-1.5 font-medium">En az maaş beklentin (isteğe bağlı)</legend>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tutar" error={error("salaryMin")}>
                  <TextInput
                    inputMode="numeric"
                    value={form.salaryMin?.toLocaleString("tr-TR") ?? ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      set(i, { salaryMin: digits ? Number(digits) : null });
                    }}
                  />
                </Field>
                <Field label="Para birimi" error={error("salaryCurrency")}>
                  <Select value={form.salaryCurrency} onChange={(e) => set(i, { salaryCurrency: e.target.value })}>
                    <option value="">Seç</option>
                    {currencies.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Dönem">
                  <Select
                    value={form.salaryPeriod}
                    onChange={(e) => set(i, { salaryPeriod: e.target.value as CountryForm["salaryPeriod"] })}
                  >
                    <option value="month">Aylık</option>
                    <option value="year">Yıllık</option>
                  </Select>
                </Field>
                <Field label="Net veya brüt">
                  <Select
                    value={form.salaryBasis}
                    onChange={(e) => set(i, { salaryBasis: e.target.value as CountryForm["salaryBasis"] })}
                  >
                    <option value="net">Net</option>
                    <option value="gross">Brüt</option>
                  </Select>
                </Field>
              </div>
            </fieldset>
            {item.questions.map((question) => (
              <Field
                key={question.key}
                label={`${question.label} (isteğe bağlı)`}
                hint={question.hint}
                error={error(`answers.${question.key}`)}
              >
                <Select
                  value={form.answers[question.key] ?? ""}
                  onChange={(e) => set(i, { answers: { ...form.answers, [question.key]: e.target.value } })}
                >
                  <option value="">Cevaplamadım</option>
                  {question.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
          </section>
        );
      })}
      <StepFooter backHref={navigation.backHref} message={message} pending={pending} label={navigation.submitLabel} />
    </form>
  );
}
