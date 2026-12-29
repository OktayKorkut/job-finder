import { execFileSync } from "node:child_process";

export interface LocalSupabase {
  API_URL: string;
  PUBLISHABLE_KEY: string;
  SECRET_KEY: string;
  MAILPIT_URL: string;
}

/** Tests only ever run against the local stack, never against a hosted project. */
export function localSupabase(): LocalSupabase {
  let output: string;
  try {
    output = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    throw new Error("The local Supabase stack is not running. Start it with `pnpm db:start`.");
  }
  const status = JSON.parse(output.slice(output.indexOf("{"))) as LocalSupabase;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(status.API_URL)) throw new Error("Supabase is not local");
  return status;
}
