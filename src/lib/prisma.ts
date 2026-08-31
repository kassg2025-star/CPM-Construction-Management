import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
    // Explicit transaction options safe for pgbouncer transaction-mode pooling.
    // pgbouncer=true in DATABASE_URL already disables prepared statements;
    // these options ensure interactive transactions also respect the pool limits.
    transactionOptions: {
      maxWait: 20_000,  // ms to wait for a pool slot before P2024 (matches pool_timeout=20)
      timeout:  30_000, // ms max total transaction duration
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// In development, reuse the client across hot-reloads so we don't exhaust
// connection slots by creating a new PrismaClient on every file change.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Lightweight connectivity check — used by instrumentation.ts at startup.
 * Must only be called fire-and-forget (no await at the call site) to avoid
 * blocking server startup and competing with the first real API requests.
 */
export async function ensureDbConnected(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
