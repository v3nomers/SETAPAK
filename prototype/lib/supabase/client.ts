import { createBrowserClient } from "@supabase/ssr";

let browserClient: ReturnType<typeof createBrowserClient> | undefined;

export function getSupabaseBrowserClient() {
  const viteEnvironment = (
    import.meta as ImportMeta & {
      env?: Record<string, string | undefined>;
    }
  ).env;
  const nextEnvironment =
    typeof process !== "undefined" ? process.env : undefined;
  const url =
    nextEnvironment?.NEXT_PUBLIC_SUPABASE_URL ??
    viteEnvironment?.VITE_SUPABASE_URL;
  const publishableKey =
    nextEnvironment?.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    viteEnvironment?.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Konfigurasi Supabase belum tersedia. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  browserClient ??= createBrowserClient(url, publishableKey);
  return browserClient;
}
