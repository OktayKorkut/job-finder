import { planExtraction } from "@/domain/extraction-plan";
import { parseFactDraft, type FactDraft, type SingleFactKind } from "@/domain/facts";
import type {
  CodeProfileReader, CodeRepository, FactStore, Logger, ProfileReader, SourceStore,
} from "./ports";
import { done, fail, UserFacingError, type FieldErrors, type Result } from "./result";

interface Dependencies {
  profile: ProfileReader;
  sources: SourceStore;
  facts: FactStore;
  code: CodeProfileReader;
  logger: Logger;
  newId: () => string;
}

export interface LinksInput {
  github: string;
  linkedin: string;
  website: string;
}

const MAX_PROJECTS = 12;

/** Saves the links the user typed and reads the public GitHub repositories, if any. */
export async function addLinks(deps: Dependencies, input: LinksInput): Promise<Result> {
  const typed: [keyof LinksInput & SingleFactKind, string][] = [
    ["github", toGithubUrl(input.github)],
    ["linkedin", toLinkedinUrl(input.linkedin)],
    ["website", withHttps(input.website)],
  ];
  const drafts: FactDraft[] = [];
  const fieldErrors: FieldErrors = {};
  for (const [kind, text] of typed) {
    if (!text) continue;
    const parsed = parseFactDraft(kind, { text });
    if (parsed.success) drafts.push(parsed.data);
    else fieldErrors[kind] = parsed.error.issues[0].message;
  }
  if (Object.keys(fieldErrors).length > 0) return fail("Bağlantıları kontrol et.", fieldErrors);

  const { facts, sources } = await deps.profile.load();
  // An emptied field means "do not use this", including a link read from a CV.
  const cleared = typed.filter(([, text]) => !text).map(([kind]) => kind as string);
  const unwanted = facts.filter((f) => cleared.includes(f.kind) && f.status !== "rejected").map((f) => f.id);
  if (unwanted.length > 0) await deps.facts.decide([], unwanted);
  for (const draft of drafts) {
    const saved = facts.find((f) => f.kind === draft.kind && f.status === "confirmed");
    if (saved && JSON.stringify(saved.value) === JSON.stringify(draft.value)) continue;
    await deps.facts.save(saved?.id ?? null, draft.kind, draft);
  }

  const github = drafts.find((d) => d.kind === "github");
  if (!github) return done;
  const username = usernameFrom(github.value.text);
  const previous = sources.find((s) => s.kind === "github" && s.label.toLowerCase() === username.toLowerCase());
  if (previous?.status === "ready") return done;
  if (previous) await deps.sources.delete(previous.id);
  return readGithub(deps, username);
}

async function readGithub(deps: Dependencies, username: string): Promise<Result> {
  const id = deps.newId();
  await deps.sources.create({ id, kind: "github", label: username, storagePath: null });
  try {
    const repositories = await deps.code.publicRepositories(username);
    const { facts } = await deps.profile.load();
    await deps.sources.applyExtraction(id, "full", planExtraction(facts, factsFromRepositories(repositories)));
    return done;
  } catch (error) {
    const known = error instanceof UserFacingError;
    if (!known) deps.logger.error("GitHub import failed", error);
    const message = known ? error.message : "GitHub'a şu an ulaşılamadı. Biraz sonra tekrar dene veya boş bırakıp devam et.";
    await deps.sources.markFailed(id, message);
    return fail(message, { github: message });
  }
}

export function factsFromRepositories(repositories: readonly CodeRepository[]): FactDraft[] {
  const projects = repositories.slice(0, MAX_PROJECTS).map((repo) => ({
    kind: "project" as const,
    value: { name: repo.name, description: repo.description, url: repo.url, role: "", teamwork: "" as const },
  }));
  const byLanguage = new Map<string, string[]>();
  for (const repo of repositories) {
    if (repo.language) byLanguage.set(repo.language, [...(byLanguage.get(repo.language) ?? []), repo.name]);
  }
  const skills = [...byLanguage].map(([name, repos]) => ({
    kind: "skill" as const,
    value: { name, usage: `GitHub: ${repos.slice(0, 5).join(", ")}` },
  }));
  return [...projects, ...skills].flatMap((draft): FactDraft[] => {
    const parsed = parseFactDraft(draft.kind, draft.value);
    return parsed.success ? [parsed.data] : [];
  });
}

function withHttps(value: string): string {
  const trimmed = value.trim();
  return !trimmed || /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** Accepts a bare user name, "@name" or a full address. */
function toGithubUrl(value: string): string {
  const trimmed = value.trim().replace(/^@/, "");
  if (!trimmed) return "";
  if (!/[/.]/.test(trimmed)) return `https://github.com/${trimmed}`;
  return withHttps(trimmed).replace(/^http:/i, "https:").replace(/^https:\/\/www\./i, "https://");
}

function toLinkedinUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!/[/.]/.test(trimmed)) return `https://www.linkedin.com/in/${trimmed.replace(/^@/, "")}`;
  return withHttps(trimmed).replace(/^http:/i, "https:").replace(/[?#].*$/, "");
}

function usernameFrom(githubUrl: string): string {
  return new URL(githubUrl).pathname.split("/")[1];
}
