/**
 * src/lib/supabase.ts
 *
 * All Supabase client construction is deferred to call time — no createClient()
 * runs at module evaluation. This allows Next.js to import this file during
 * production builds without crashing when env vars are absent.
 *
 * Public variables (NEXT_PUBLIC_*) are safe for browser bundles.
 * SUPABASE_SERVICE_ROLE_KEY is server-only — never expose to the browser.
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const STORAGE_BUCKET = "cpm-files";

// ─── helpers ──────────────────────────────────────────────────────────────────

function getUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  return url;
}

function getAnonKey(): string {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is not set");
  return key;
}

function getServiceKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return key;
}

// ─── browser client (anon key, safe for client components) ───────────────────

let _browserClient: SupabaseClient | null = null;

/**
 * Returns the browser-safe Supabase client (anon key).
 * Use in client components and server components that don't need elevated access.
 */
export function getSupabaseBrowser(): SupabaseClient {
  if (!_browserClient) {
    _browserClient = createClient(getUrl(), getAnonKey());
  }
  return _browserClient;
}

/**
 * Named alias kept for any existing callers of `supabase.*`.
 * Resolves lazily — safe to import at module level.
 */
export const supabase: SupabaseClient = new Proxy(
  {} as SupabaseClient,
  {
    get(_target, prop: string | symbol) {
      return (getSupabaseBrowser() as unknown as Record<string | symbol, unknown>)[prop];
    },
  }
);

// ─── server-only admin client (service-role key, never use in browser) ───────

/**
 * Returns a fresh server-side Supabase admin client.
 * Uses the service-role key — call only from API routes or server actions.
 */
export function getSupabaseAdmin(): SupabaseClient {
  return createClient(getUrl(), getServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// ─── storage helpers (server-side only) ──────────────────────────────────────

/**
 * Upload a file buffer to Supabase Storage.
 * Returns the storage path and public URL (null if private).
 * Call only from API routes / server actions.
 */
export async function uploadFile(
  file: File | Buffer,
  storagePath: string,
  contentType: string,
  isPublic = false
): Promise<{ storagePath: string; storageUrl: string | null }> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, { contentType, upsert: false });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  let storageUrl: string | null = null;
  if (isPublic) {
    const { data: urlData } = admin.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(data.path);
    storageUrl = urlData.publicUrl;
  }

  return { storagePath: data.path, storageUrl };
}

/**
 * Get a signed URL for a private file (default: valid for 1 hour).
 * Call only from API routes / server actions.
 */
export async function getSignedUrl(
  storagePath: string,
  expiresIn = 3600
): Promise<string> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresIn);

  if (error) throw new Error(`Signed URL failed: ${error.message}`);
  return data.signedUrl;
}

/**
 * Delete a file from Supabase Storage.
 * Call only from API routes / server actions.
 */
export async function deleteFile(storagePath: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage
    .from(STORAGE_BUCKET)
    .remove([storagePath]);
  if (error) throw new Error(`Delete failed: ${error.message}`);
}
