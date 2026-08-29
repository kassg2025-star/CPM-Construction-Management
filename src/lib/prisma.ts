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

let dbConnectPromise: Promise<void> | undefined;

export function ensureDbConnected(): Promise<void> {
  if (!dbConnectPromise) {
    dbConnectPromise = prisma.$connect().catch((error) => {
      dbConnectPromise = undefined;
      throw error;
    });
  }
  return dbConnectPromise;
}
