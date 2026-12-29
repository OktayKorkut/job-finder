import { baseGroupKey, isSingleKind, mergeFacts, type Fact, type FactDraft } from "./facts";

export interface ExtractionPlan {
  /** New suggestions the user has not seen. */
  inserts: { draft: FactDraft; groupKey: string }[];
  /** Existing suggestions enriched with details from the new source. */
  updates: { id: string; draft: FactDraft }[];
  /** Existing facts the new source also supports. */
  links: string[];
}

/**
 * Decides how facts read from one source combine with what the profile holds.
 * Confirmed and rejected facts are the user's decision, so they never change here.
 */
export function planExtraction(existing: readonly Fact[], drafts: readonly FactDraft[]): ExtractionPlan {
  const plan: ExtractionPlan = { inserts: [], updates: [], links: [] };
  const updates = new Map<string, FactDraft>();
  const links = new Set<string>();

  for (const { draft, groupKey } of assignGroupKeys(drafts)) {
    const group = existing.filter((f) => f.kind === draft.kind && f.groupKey === groupKey);
    const decided = group.find((f) => f.status !== "suggested" && mergeFacts(f, draft));
    if (decided) {
      links.add(decided.id);
      continue;
    }
    const open = group
      .filter((f) => f.status === "suggested")
      .map((fact) => ({ fact, merged: mergeFacts(updates.get(fact.id) ?? toDraft(fact), draft) }))
      .find((candidate) => candidate.merged !== null);
    if (open?.merged) {
      links.add(open.fact.id);
      if (JSON.stringify(open.merged.value) !== JSON.stringify(open.fact.value)) {
        updates.set(open.fact.id, open.merged);
      }
      continue;
    }
    plan.inserts.push({ draft, groupKey });
  }

  plan.updates = [...updates].map(([id, draft]) => ({ id, draft }));
  plan.links = [...links];
  return plan;
}

function toDraft(fact: Fact): FactDraft {
  return { kind: fact.kind, value: fact.value } as FactDraft;
}

/**
 * One document does not contradict itself: two degrees from the same school are two
 * facts. Repeats that say the same thing collapse; the others get a numbered key.
 */
function assignGroupKeys(drafts: readonly FactDraft[]): { draft: FactDraft; groupKey: string }[] {
  const result: { draft: FactDraft; groupKey: string }[] = [];
  const seen = new Map<string, number>();
  for (const draft of drafts) {
    const base = baseGroupKey(draft);
    const id = `${draft.kind}:${base}`;
    const repeat = result.findIndex(
      (r) => r.draft.kind === draft.kind && baseGroupKey(r.draft) === base && mergeFacts(r.draft, draft),
    );
    if (repeat >= 0) {
      result[repeat].draft = mergeFacts(result[repeat].draft, draft)!;
      continue;
    }
    const count = (seen.get(id) ?? 0) + 1;
    seen.set(id, count);
    // A second e-mail or phone in one CV is still a choice for the user.
    result.push({ draft, groupKey: isSingleKind(draft.kind) || count === 1 ? base : `${base}#${count}` });
  }
  return result;
}

/** Finds the key for a fact the user typed, or reports that it already exists. */
export function groupKeyForUserFact(
  existing: readonly Fact[],
  draft: FactDraft,
  editingId: string | null,
): { groupKey: string } | { duplicateOf: Fact } {
  const base = baseGroupKey(draft);
  if (isSingleKind(draft.kind)) return { groupKey: base };

  const others = existing.filter((f) => f.kind === draft.kind && f.id !== editingId && f.status !== "rejected");
  const siblings = others.filter((f) => f.groupKey === base || f.groupKey.startsWith(`${base}#`));
  const duplicate = siblings.find((f) => f.status === "confirmed" && mergeFacts(f, draft));
  if (duplicate) return { duplicateOf: duplicate };

  const editing = existing.find((f) => f.id === editingId);
  if (editing && (editing.groupKey === base || editing.groupKey.startsWith(`${base}#`))) {
    return { groupKey: editing.groupKey };
  }
  const taken = new Set(siblings.map((f) => f.groupKey));
  let groupKey = base;
  for (let n = 2; taken.has(groupKey); n++) groupKey = `${base}#${n}`;
  return { groupKey };
}
