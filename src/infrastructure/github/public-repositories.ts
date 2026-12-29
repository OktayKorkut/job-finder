import { z } from "zod";
import type { CodeProfileReader, CodeRepository } from "@/application/ports";
import { UserFacingError } from "@/application/result";

const responseSchema = z.array(
  z.object({
    name: z.string(),
    description: z.string().nullable(),
    html_url: z.url(),
    language: z.string().nullable(),
    fork: z.boolean(),
  }),
);

/** Reads what anyone can see on GitHub; private repositories are never requested. */
export class GithubPublicRepositories implements CodeProfileReader {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async publicRepositories(username: string): Promise<CodeRepository[]> {
    const response = await this.fetcher(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=owner&sort=pushed&per_page=100`,
      {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "job-finder" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.status === 404) throw new UserFacingError("Bu adla bir GitHub hesabı bulunamadı.");
    if (response.status === 403 || response.status === 429) {
      throw new UserFacingError("GitHub şu an çok fazla istek aldığı için cevap vermedi. Bir saat içinde tekrar dene.");
    }
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return responseSchema
      .parse(await response.json())
      .filter((repo) => !repo.fork)
      .map((repo) => ({
        name: repo.name,
        description: repo.description ?? "",
        url: repo.html_url,
        language: repo.language ?? "",
      }));
  }
}
