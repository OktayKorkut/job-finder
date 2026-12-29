import { defineConfig, devices } from "@playwright/test";
import { localSupabase } from "./tests/support/local-supabase";

const { API_URL, PUBLISHABLE_KEY } = localSupabase();
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  forbidOnly: true,
  use: { baseURL, locale: "tr-TR" },
  projects: [{ name: "phone", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "pnpm build && pnpm start --port 3100",
    url: `${baseURL}/login`,
    timeout: 180_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: API_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      APP_URL: baseURL,
      ANTHROPIC_API_KEY: "", // Tests never call a paid service.
    },
  },
});
