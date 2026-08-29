import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Verifies the database connection is reachable by running a lightweight query.
 * Called from src/instrumentation.ts at server startup.
 * Failures are intentionally non-fatal — the server starts regardless and each
 * API route handles its own Prisma errors.
 */
export async function ensureDbConnected(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
