export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fire the connectivity check without awaiting it.
    // If Supabase is cold/sleeping this can take several seconds; blocking here
    // causes the first real API requests to compete for the pool slot and P2024.
    // The check is purely diagnostic — API routes handle their own Prisma errors.
    const { ensureDbConnected } = await import("@/lib/prisma");
    ensureDbConnected().catch(() => {
      // Non-fatal: Supabase pooler may still be waking up.
      // The first API request will establish the real connection.
    });
  }
}
