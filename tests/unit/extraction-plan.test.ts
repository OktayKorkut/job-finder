import { describe, expect, it } from "vitest";
import { groupKeyForUserFact, planExtraction } from "@/domain/extraction-plan";
import { draft, fact } from "../support/facts";

describe("planExtraction", () => {
  it("links a repeated fact instead of adding it again", () => {
    const known = fact(draft("skill"));
    expect(planExtraction([known], [draft("skill", { name: "go" })])).toEqual({ inserts: [], updates: [], links: [known.id] });
  });
  it("enriches an open suggestion", () => {
    const known = fact(draft("skill"));
    const plan = planExtraction([known], [draft("skill", { usage: "Acme'de servis yazdı" })]);
    expect(plan.updates).toEqual([{ id: known.id, draft: draft("skill", { usage: "Acme'de servis yazdı" }) }]);
  });
  it("adds a contradiction as a second variant of the same group", () => {
    const known = fact(draft("experience"), "confirmed");
    const plan = planExtraction([known], [draft("experience", { title: "Team Lead" })]);
    expect(plan.inserts).toHaveLength(1);
    expect(plan.inserts[0].groupKey).toBe(known.groupKey);
  });
  it("does not bring back what the user rejected, nor change what they confirmed", () => {
    const rejected = fact(draft("skill", { name: "PHP" }), "rejected");
    const confirmed = fact(draft("skill", { name: "Go" }), "confirmed");
    const plan = planExtraction([rejected, confirmed], [draft("skill", { name: "PHP" }), draft("skill", { usage: "x" })]);
    expect(plan).toEqual({ inserts: [], updates: [], links: [rejected.id, confirmed.id] });
  });
  it("keeps two degrees from one school apart", () => {
    const plan = planExtraction([], [draft("education"), draft("education", { degree: "Yüksek lisans" })]);
    expect(new Set(plan.inserts.map((i) => i.groupKey)).size).toBe(2);
  });
  it("collapses repeats inside one document", () => {
    expect(planExtraction([], [draft("skill"), draft("skill")]).inserts).toHaveLength(1);
  });
  it("offers two e-mails in one document as a choice", () => {
    const plan = planExtraction([], [draft("email"), draft("email", { text: "other@example.com" })]);
    expect(plan.inserts.map((i) => i.groupKey)).toEqual(["email", "email"]);
  });
});

describe("groupKeyForUserFact", () => {
  it("reports a duplicate of a confirmed fact", () => {
    const known = fact(draft("skill"), "confirmed");
    expect(groupKeyForUserFact([known], draft("skill"), null)).toEqual({ duplicateOf: known });
  });
  it("gives a different entry its own key so nothing is overwritten", () => {
    const known = fact(draft("education"), "confirmed");
    const key = groupKeyForUserFact([known], draft("education", { degree: "Doktora" }), null);
    expect(key).toEqual({ groupKey: `${known.groupKey}#2` });
  });
  it("keeps the key while editing, so the rival variant is settled", () => {
    const edited = fact(draft("experience"));
    const rival = fact(draft("experience", { title: "Team Lead" }));
    expect(groupKeyForUserFact([edited, rival], draft("experience", { title: "Tech Lead" }), edited.id)).toEqual({
      groupKey: edited.groupKey,
    });
  });
});
