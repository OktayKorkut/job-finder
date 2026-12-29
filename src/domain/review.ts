import { FACT_KINDS, type Fact, type FactKind } from "./facts";

export interface FactGroup {
  kind: FactKind;
  groupKey: string;
  variants: Fact[];
  /** Variant selected when the screen opens; null means the user has to choose. */
  defaultId: string | null;
}

/** Groups the facts still in play; more than one variant means a contradiction. */
export function groupForReview(facts: readonly Fact[]): FactGroup[] {
  const groups = new Map<string, FactGroup>();
  for (const fact of facts) {
    if (fact.status === "rejected") continue;
    const key = `${fact.kind}:${fact.groupKey}`;
    const group = groups.get(key) ?? { kind: fact.kind, groupKey: fact.groupKey, variants: [], defaultId: null };
    group.variants.push(fact);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const confirmed = group.variants.find((f) => f.status === "confirmed");
    group.defaultId = confirmed?.id ?? (group.variants.length === 1 ? group.variants[0].id : null);
  }
  return [...groups.values()].sort((a, b) => FACT_KINDS.indexOf(a.kind) - FACT_KINDS.indexOf(b.kind));
}

export type ReviewDecision =
  | { ok: true; confirm: string[]; reject: string[] }
  | { ok: false; reason: "unknown_fact" | "two_variants" };

/**
 * Turns what the user saw and ticked into confirm/reject lists. Facts that arrived after
 * the screen was opened are not in `shownIds`, so they stay open.
 */
export function decideReview(
  facts: readonly Fact[],
  shownIds: readonly string[],
  selectedIds: readonly string[],
): ReviewDecision {
  const shown = new Set(shownIds);
  const selected = new Set(selectedIds);
  const known = new Map(facts.map((f) => [f.id, f]));
  if ([...selected].some((id) => !shown.has(id)) || [...shown].some((id) => !known.has(id))) {
    return { ok: false, reason: "unknown_fact" };
  }
  const taken = new Set<string>();
  for (const id of selected) {
    const fact = known.get(id)!;
    const key = `${fact.kind}:${fact.groupKey}`;
    if (taken.has(key)) return { ok: false, reason: "two_variants" };
    taken.add(key);
  }
  return { ok: true, confirm: [...selected], reject: [...shown].filter((id) => !selected.has(id)) };
}
