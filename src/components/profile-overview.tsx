import Link from "next/link";
import type { ReactNode } from "react";
import { countryRule } from "@/domain/countries";
import { countryName } from "@/domain/country-names";
import { FACT_KINDS } from "@/domain/facts";
import type { TargetCountry } from "@/domain/preferences";
import type { MissingItem, OnboardingStep, Profile } from "@/domain/profile";
import {
  AUTHORIZATION_LABELS, AVAILABILITY_LABELS, EMPLOYMENT_LABELS, factDetails, factTitle, KIND_LABELS,
  SENIORITY_LABELS, WORK_MODE_LABELS,
} from "./labels";

export function MissingList({ title, items }: { title: string; items: MissingItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-warn-soft p-5 text-warn">
      <h2 className="font-semibold">{title}</h2>
      <ul className="flex flex-col">
        {items.map((item) => (
          <li key={item.message}>
            <Link
              href={`/onboarding/${item.step}`}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {item.message}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Section({ title, step, children }: { title: string; step: OnboardingStep; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          href={`/onboarding/${step}`}
          aria-label={`${title}: düzenle`}
          className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-4"
        >
          Düzenle
        </Link>
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  );
}

export function ProfileOverview({ profile }: { profile: Profile }) {
  const confirmed = profile.facts.filter((f) => f.status === "confirmed");
  const p = profile.preferences;
  return (
    <>
      <Section title="Kaynaklar" step="cv">
        {profile.sources.length === 0 ? (
          <p className="text-muted">CV veya bağlantı eklenmedi.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {profile.sources.map((s) => (
              <li key={s.id} className="wrap-anywhere">
                {s.kind === "github" ? `GitHub: ${s.label}` : s.label}
                {s.status === "failed" && <span className="text-danger"> (okunamadı)</span>}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Bilgilerin" step="review">
        {confirmed.length === 0 && <p className="text-muted">Henüz onaylanmış bilgi yok.</p>}
        <dl className="flex flex-col gap-4">
          {FACT_KINDS.filter((kind) => confirmed.some((f) => f.kind === kind)).map((kind) => (
            <Row key={kind} label={KIND_LABELS[kind]}>
              {kind === "skill" ? (
                confirmed.filter((f) => f.kind === kind).map(factTitle).join(", ")
              ) : (
                <ul className="flex flex-col gap-2">
                  {confirmed
                    .filter((f) => f.kind === kind)
                    .map((f) => (
                      <li key={f.id}>
                        {factTitle(f)}
                        {factDetails(f)[0] && (
                          <span className="line-clamp-2 block text-sm text-muted">{factDetails(f)[0]}</span>
                        )}
                      </li>
                    ))}
                </ul>
              )}
            </Row>
          ))}
        </dl>
      </Section>
      <Section title="İş tercihlerin" step="preferences">
        {p ? (
          <dl className="flex flex-col gap-3">
            <Row label="Roller">{p.roles.join(", ")}</Row>
            <Row label="Seviye">{p.seniorities.map((s) => SENIORITY_LABELS[s]).join(", ")}</Row>
            <Row label="Çalışma şekli">{p.workModes.map((m) => WORK_MODE_LABELS[m]).join(", ")}</Row>
            <Row label="Çalışma türü">{p.employmentTypes.map((t) => EMPLOYMENT_LABELS[t]).join(", ")}</Row>
            <Row label="Taşınma">{p.openToRelocation ? "Taşınabilirim" : "Taşınmayı düşünmüyorum"}</Row>
            <Row label="Başlama">{describeAvailability(p)}</Row>
          </dl>
        ) : (
          <p className="text-muted">Henüz girilmedi.</p>
        )}
      </Section>
      {profile.countries.length > 0 && (
        <Section title="Ülkeler" step="countries">
          <dl className="flex flex-col gap-3">
            {profile.countries.map((c) => (
              <Row key={c.code} label={countryName(c.code)}>
                {describeCountry(c).map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </Row>
            ))}
          </dl>
        </Section>
      )}
    </>
  );
}

function describeAvailability(p: NonNullable<Profile["preferences"]>): string {
  if (p.availability === "notice") return `${p.noticeWeeks} hafta sonra`;
  if (p.availability === "date") {
    return new Date(`${p.availableFrom}T00:00:00Z`).toLocaleDateString("tr-TR", { dateStyle: "long", timeZone: "UTC" });
  }
  return p.availability === "" ? "Belirtilmedi" : AVAILABILITY_LABELS[p.availability];
}

function describeCountry({ code, cities, details }: TargetCountry): string[] {
  const lines = [cities.length ? cities.join(", ") : "Bütün şehirler"];
  if (!details) return [...lines, "Çalışma izni cevaplanmadı"];
  lines.push([AUTHORIZATION_LABELS[details.workAuthorization], details.permitType].filter(Boolean).join(": "));
  if (details.salaryMin !== null) {
    const period = details.salaryPeriod === "month" ? "aylık" : "yıllık";
    const basis = details.salaryBasis === "net" ? "net" : "brüt";
    lines.push(`En az ${details.salaryMin.toLocaleString("tr-TR")} ${details.salaryCurrency}, ${period} ${basis}`);
  }
  for (const question of countryRule(code).questions) {
    const answer = question.options.find((o) => o.value === details.answers[question.key]);
    if (answer) lines.push(`${question.label}: ${answer.label}`);
  }
  return lines;
}
