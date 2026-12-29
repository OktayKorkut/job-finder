import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { planExtraction } from "@/domain/extraction-plan";
import { countryDetailsSchema, jobPreferencesSchema } from "@/domain/preferences";
import type { Database } from "@/infrastructure/supabase/database.types";
import {
  SupabaseAccountStore, SupabaseCvFileStore, SupabaseFactStore, SupabaseOnboardingStore, SupabasePreferencesStore,
  SupabaseProfileReader, SupabaseSourceStore,
} from "@/infrastructure/supabase/profile-repository";
import { draft } from "../support/facts";
import { localSupabase } from "../support/local-supabase";

const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient<Database>(API_URL, SECRET_KEY, options);

async function createUser() {
  const email = `${crypto.randomUUID()}@example.com`;
  const password = crypto.randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const db: SupabaseClient<Database> = createClient<Database>(API_URL, PUBLISHABLE_KEY, options);
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  const id = data.user.id;
  return {
    id,
    db,
    profile: new SupabaseProfileReader(db),
    onboarding: new SupabaseOnboardingStore(db, id),
    sources: new SupabaseSourceStore(db, id),
    facts: new SupabaseFactStore(db),
    preferences: new SupabasePreferencesStore(db, id),
    files: new SupabaseCvFileStore(db, id),
    account: new SupabaseAccountStore(db),
  };
}
type User = Awaited<ReturnType<typeof createUser>>;

let user: User;
let stranger: User;
beforeAll(async () => {
  [user, stranger] = await Promise.all([createUser(), createUser()]);
});
afterAll(async () => {
  await Promise.all([user, stranger].map((u) => admin.auth.admin.deleteUser(u.id)));
});

async function addSource(owner: User, drafts: Parameters<typeof planExtraction>[1]) {
  const id = crypto.randomUUID();
  await owner.sources.create({ id, kind: "cv", label: "cv.pdf", storagePath: `${owner.id}/${id}.pdf` });
  const { facts } = await owner.profile.load();
  await owner.sources.applyExtraction(id, "full", planExtraction(facts, drafts));
  return id;
}

describe("a new account", () => {
  it("starts at the first step with batch approval", async () => {
    expect(await stranger.profile.load()).toEqual({
      onboardingStep: "cv", onboardingCompleted: false, submissionMode: "batch_approval",
      sources: [], facts: [], preferences: null, countries: [],
    });
  });
  it("saves progress and the submission mode", async () => {
    await user.onboarding.setStep("review");
    await user.onboarding.setSubmissionMode("automatic");
    await user.onboarding.complete();
    expect(await user.profile.load()).toMatchObject({
      onboardingStep: "review", onboardingCompleted: true, submissionMode: "automatic",
    });
    expect((await stranger.profile.load()).submissionMode).toBe("batch_approval");
  });
});

describe("facts", () => {
  it("keeps track of both sources, settles a contradiction and survives source removal", async () => {
    const first = await addSource(user, [draft("skill"), draft("experience")]);
    const second = await addSource(user, [draft("skill"), draft("experience", { title: "Team Lead" }), draft("project")]);
    let { facts } = await user.profile.load();
    expect(facts.find((f) => f.kind === "skill")?.sourceIds.sort()).toEqual([first, second].sort());
    const [developer, lead] = facts.filter((f) => f.kind === "experience");
    expect(developer.groupKey).toBe(lead.groupKey);

    await user.facts.decide([lead.id], [developer.id]);
    await user.facts.decide([developer.id], [lead.id]); // Changing one's mind works in one call.
    await user.sources.delete(second);
    ({ facts } = await user.profile.load());
    expect(facts.some((f) => f.kind === "project")).toBe(false); // Only the removed source supported it.
    expect(facts.some((f) => f.kind === "skill")).toBe(true);
    expect(facts.find((f) => f.id === developer.id)?.status).toBe("confirmed");
  });

  it("replaces the rival value when the user types their own", async () => {
    const id = await user.facts.save(null, "phone", draft("phone"));
    const newId = await user.facts.save(null, "phone", draft("phone", { text: "+90 555 111 11 11" }));
    const phones = (await user.profile.load()).facts.filter((f) => f.kind === "phone");
    expect(phones.find((f) => f.id === id)?.status).toBe("rejected");
    expect(phones.find((f) => f.id === newId)?.status).toBe("confirmed");
  });

  it("saves nothing when an extraction cannot be saved whole", async () => {
    const before = (await user.profile.load()).facts.length;
    const plan = planExtraction([], [draft("location")]);
    await expect(user.sources.applyExtraction(crypto.randomUUID(), "full", plan)).rejects.toThrow();
    expect((await user.profile.load()).facts).toHaveLength(before);
  });
});

describe("preferences", () => {
  const save = (codes: string[]) =>
    user.preferences.savePreferences(
      jobPreferencesSchema.parse({
        roles: ["Backend Engineer"], seniorities: ["mid"], workModes: ["remote"], employmentTypes: ["full_time"],
        openToRelocation: true, availability: "date", noticeWeeks: null, availableFrom: "2027-03-01",
        countries: codes.map((code) => ({ code, cities: ["Merkez"] })),
      }),
    );

  it("keeps answers of a country that stays and drops one that is removed", async () => {
    await save(["TR", "DE"]);
    const answer = (code: string) =>
      countryDetailsSchema.parse({
        code, workAuthorization: "citizen", permitType: "", salaryMin: 50_000, salaryCurrency: "EUR",
        salaryPeriod: "year", salaryBasis: "gross", answers: code === "TR" ? { military_service: "exempt" } : {},
      });
    await user.preferences.saveCountryDetails([answer("TR"), answer("DE")]);
    await save(["NL", "TR"]);
    const { countries, preferences } = await user.profile.load();
    expect(countries.map((c) => [c.code, c.details?.answers])).toEqual([
      ["NL", undefined],
      ["TR", { military_service: "exempt" }],
    ]);
    expect(preferences?.availableFrom).toBe("2027-03-01");
  });
});

describe("isolation between users", () => {
  const tables = [
    "profiles", "profile_sources", "profile_facts", "fact_sources", "job_preferences", "target_countries",
  ] as const;

  it.each(tables)("hides %s of others and everything from anonymous visitors", async (table) => {
    const own = await user.db.from(table).select("user_id");
    expect(own.data?.length).toBeGreaterThan(0);
    const foreign = await stranger.db.from(table).select("user_id").eq("user_id", user.id);
    expect(foreign.data).toEqual([]);
    const anonymous = await createClient<Database>(API_URL, PUBLISHABLE_KEY, options).from(table).select("user_id");
    expect(anonymous.error).not.toBeNull();
  });

  it("does not let anyone write into another profile", async () => {
    const { facts, sources } = await user.profile.load();
    await stranger.facts.decide([], facts.map((f) => f.id));
    await stranger.sources.delete(sources[0].id);
    await expect(stranger.facts.save(facts[0].id, facts[0].groupKey, facts[0])).rejects.toThrow("fact not found");
    const insert = await stranger.db
      .from("profile_facts")
      .insert({ user_id: user.id, kind: "location", group_key: "location", value: { text: "x" } });
    expect(insert.error?.code).toBe("42501");
    expect(await user.profile.load()).toMatchObject({ facts, sources });
  });

  it("does not link a fact to someone else's source", async () => {
    const theirs = (await user.profile.load()).sources[0].id;
    const mine = await stranger.facts.save(null, "location", draft("location"));
    const link = await stranger.db
      .from("fact_sources")
      .insert({ fact_id: mine, source_id: theirs, user_id: stranger.id });
    expect(link.error?.code).toBe("23503");
  });

  it("keeps CV files private", async () => {
    const file = { name: "cv.pdf", format: "pdf" as const, bytes: new TextEncoder().encode("%PDF-1.7") };
    const path = await user.files.upload(crypto.randomUUID(), file);
    expect((await user.db.storage.from("cvs").download(path)).error).toBeNull();
    expect((await stranger.db.storage.from("cvs").download(path)).error).not.toBeNull();
    const intrusion = await stranger.db.storage
      .from("cvs")
      .upload(`${user.id}/x.pdf`, file.bytes, { contentType: "application/pdf" });
    expect(intrusion.error).not.toBeNull();
    await user.files.remove([path]);
    expect((await user.db.storage.from("cvs").download(path)).error).not.toBeNull();
  });
});

it("deletes the caller's account and nothing else", async () => {
  const leaving = await createUser();
  await leaving.facts.save(null, "location", draft("location"));
  await leaving.account.delete();
  const rows = await admin.auth.admin.getUserById(leaving.id);
  expect(rows.data.user).toBeNull();
  expect((await user.profile.load()).facts.length).toBeGreaterThan(0);
});
