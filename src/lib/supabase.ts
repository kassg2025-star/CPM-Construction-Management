import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browserClient: SupabaseClient | undefined;

// Browser-safe client (uses anon key). Created lazily so importing this
// module never throws when env vars aren't present (e.g. during build).
export function getSupabase(): SupabaseClient {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY not set"
    );
  }
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return browserClient;
}

// Server-only admin client (NEVER import in client components)
// Only use in API routes / server actions
export function getSupabaseAdmin() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL not set");
  if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY not set");
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });
}

export const STORAGE_BUCKET = "cpm-files";

/**
 * Upload a file to Supabase Storage.
 * Returns the storage path and public URL.
 * Call from API routes only (server-side).
 */
export async function uploadFile(
  file: File | Buffer,
  path: string,
  contentType: string,
  isPublic = false
): Promise<{ storagePath: string; storageUrl: string | null }> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      contentType,
      upsert: false,
    });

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
 * Get a signed URL for a private file (valid for 1 hour).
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
 * Delete a file from storage.
 */
export async function deleteFile(storagePath: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage
    .from(STORAGE_BUCKET)
    .remove([storagePath]);
  if (error) throw new Error(`Delete failed: ${error.message}`);
}
