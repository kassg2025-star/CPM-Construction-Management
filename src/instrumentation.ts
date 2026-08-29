export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureDbConnected } = await import("@/lib/prisma");
    await ensureDbConnected().catch(() => {
      // Supabase may still be waking; API routes share the same retry promise.
    });
  }
}
