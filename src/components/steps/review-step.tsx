"use client";

import { useState } from "react";
import { submitReview } from "@/app/actions";
import { isSingleKind, LIST_FACT_KINDS, SINGLE_FACT_KINDS, type Fact, type FactKind } from "@/domain/facts";
import type { ProfileSource } from "@/domain/profile";
import type { FactGroup } from "@/domain/review";
import { FactForm } from "../fact-form";
import { ADD_LABELS, factDetails, factTitle, KIND_LABELS, originLabel } from "../labels";
import { StepFooter } from "../step-footer";
import { Button } from "../ui";
import { useStep } from "../use-step";
import type { StepNavigation } from "./types";

/** "none" records that the user looked at a contradiction and wants neither version. */
type Choice = string | "none";
type Editing = { kind: FactKind; fact: Fact | null } | null;

const groupId = (group: FactGroup) => `${group.kind}:${group.groupKey}`;

export function ReviewStep({
  groups,
  sources,
  navigation,
}: {
  groups: FactGroup[];
  sources: ProfileSource[];
  navigation: StepNavigation;
}) {
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [editing, setEditing] = useState<Editing>(null);
  const { submit, pending, message, setMessage } = useStep(navigation.nextHref);

  const choiceOf = (group: FactGroup): Choice | null => {
    const made = choices[groupId(group)];
    // A choice can outlive its fact when the entry was edited or its source removed.
    if (made && (made === "none" || group.variants.some((f) => f.id === made))) return made;
    return group.defaultId;
  };
  const choose = (group: FactGroup, choice: Choice) => {
    setMessage("");
    setChoices((current) => ({ ...current, [groupId(group)]: choice }));
  };
  const unresolved = groups.filter((g) => choiceOf(g) === null).length;

  const isAdding = (kind: FactKind) => editing?.kind === kind && editing.fact === null;
  const emptySingles = SINGLE_FACT_KINDS.filter((kind) => !isAdding(kind) && !groups.some((g) => g.kind === kind));

  const finish = () => {
    if (unresolved > 0) {
      setMessage(`${unresolved} bilgide kaynaklar çelişiyor. Doğru olanı seçince devam edebilirsin.`);
      document.querySelector("[data-unresolved]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const selected = groups.map(choiceOf).filter((id): id is string => id !== null && id !== "none");
    submit(() => submitReview(groups.flatMap((g) => g.variants.map((f) => f.id)), selected));
  };

  const closeEditor = (saved: boolean) => {
    if (saved && editing?.fact) {
      const { kind, groupKey } = editing.fact;
      setChoices((current) => {
        const rest = { ...current };
        delete rest[`${kind}:${groupKey}`];
        return rest;
      });
    }
    setEditing(null);
  };

  return (
    <div className="flex flex-col gap-8">
      <p className="text-muted">
        Başvurularda yalnızca burada işaretli olanlar kullanılır. Yanlış olanın işaretini kaldır veya düzelt.
      </p>
      {[...SINGLE_FACT_KINDS.filter((kind) => !emptySingles.includes(kind)), ...LIST_FACT_KINDS].map((kind) => {
        const own = groups.filter((g) => g.kind === kind);
        const adding = isAdding(kind);
        const canAdd = !adding && (!isSingleKind(kind) || own.length === 0);
        return (
          <section key={kind} className="flex flex-col gap-3" aria-labelledby={`kind-${kind}`}>
            <h2 id={`kind-${kind}`} className="text-lg font-semibold">
              {KIND_LABELS[kind]}
            </h2>
            {own.length > 0 && (
              <ul className={kind === "skill" ? "grid gap-2 sm:grid-cols-2" : "flex flex-col gap-2"}>
                {own.map((group) => (
                  <li key={groupId(group)} className="min-w-0">
                    <Group
                      group={group}
                      sources={sources}
                      choice={choiceOf(group)}
                      editingId={editing?.fact?.id ?? null}
                      onChoose={(choice) => choose(group, choice)}
                      onEdit={(fact) => setEditing({ kind, fact })}
                      onClose={closeEditor}
                    />
                  </li>
                ))}
              </ul>
            )}
            {adding && <FactForm kind={kind} fact={null} onClose={closeEditor} />}
            {canAdd && (
              <Button variant="quiet" className="self-start" onClick={() => setEditing({ kind, fact: null })}>
                {`${ADD_LABELS[kind]} ekle`}
              </Button>
            )}
          </section>
        );
      })}
      {emptySingles.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="missing-contact">
          <h2 id="missing-contact" className="text-lg font-semibold">
            Bulunamayan bilgiler
          </h2>
          <div className="flex flex-wrap gap-2">
            {emptySingles.map((kind) => (
              <Button key={kind} variant="secondary" onClick={() => setEditing({ kind, fact: null })}>
                {`${ADD_LABELS[kind]} ekle`}
              </Button>
            ))}
          </div>
        </section>
      )}
      <StepFooter
        backHref={navigation.backHref}
        message={message}
        pending={pending}
        disabled={editing !== null}
        label={navigation.submitLabel}
        onSubmit={finish}
      />
      {editing && <p className="-mt-4 text-sm text-muted">Devam etmek için açık formu kaydet veya kapat.</p>}
    </div>
  );
}

function Group({
  group,
  sources,
  choice,
  editingId,
  onChoose,
  onEdit,
  onClose,
}: {
  group: FactGroup;
  sources: ProfileSource[];
  choice: Choice | null;
  editingId: string | null;
  onChoose: (choice: Choice) => void;
  onEdit: (fact: Fact) => void;
  onClose: (saved: boolean) => void;
}) {
  const conflict = group.variants.length > 1;
  const rows = group.variants.map((fact) =>
    fact.id === editingId ? (
      <FactForm key={fact.id} kind={fact.kind} fact={fact} onClose={onClose} />
    ) : (
      <div key={fact.id} className="flex items-start gap-2">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-start gap-3 py-2.5">
          <input
            type={conflict ? "radio" : "checkbox"}
            name={groupId(group)}
            className="mt-0.5 size-5 shrink-0 accent-accent"
            checked={choice === fact.id}
            onChange={(e) => onChoose(e.target.checked ? fact.id : "none")}
          />
          <span className="min-w-0">
            <span className="block font-medium wrap-anywhere">{factTitle(fact)}</span>
            {factDetails(fact).map((line) => (
              <span key={line} className="line-clamp-3 block text-sm whitespace-pre-line text-muted wrap-anywhere">
                {line}
              </span>
            ))}
            <span className="block text-sm text-muted wrap-anywhere">Kaynak: {originLabel(fact, sources)}</span>
          </span>
        </label>
        <Button variant="quiet" onClick={() => onEdit(fact)} aria-label={`${factTitle(fact)}: düzenle`}>
          Düzenle
        </Button>
      </div>
    ),
  );

  if (!conflict) return <div className="h-full rounded-lg border border-line bg-surface px-4">{rows}</div>;
  return (
    <fieldset
      data-unresolved={choice === null ? "" : undefined}
      className={`min-w-0 rounded-lg border bg-surface px-4 pb-2 ${choice === null ? "border-warn" : "border-line"}`}
    >
      <legend className="rounded bg-warn-soft px-2 py-0.5 text-sm font-medium text-warn">
        Kaynaklar farklı, hangisi doğru?
      </legend>
      {rows}
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="radio"
          name={groupId(group)}
          className="size-5 accent-accent"
          checked={choice === "none"}
          onChange={() => onChoose("none")}
        />
        Hiçbirini kullanma
      </label>
    </fieldset>
  );
}
