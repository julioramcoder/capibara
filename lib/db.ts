import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaAdapter?: PrismaPg;
};

function resolveConnectionString(): string | undefined {
  // Next.js loads env vars before any route module runs.
  // Only call loadEnvConfig when outside Next.js (e.g. tsx seed scripts).
  if (!process.env["DATABASE_URL"] && !process.env["DIRECT_URL"]) {
    loadEnvConfig(process.cwd(), true);
  }
  return process.env["DATABASE_URL"]?.trim() || process.env["DIRECT_URL"]?.trim();
}

const connectionString = resolveConnectionString();

const adapter =
  globalForPrisma.prismaAdapter ??
  (connectionString ? new PrismaPg({ connectionString }) : undefined);

if (process.env.NODE_ENV !== "production" && adapter) {
  globalForPrisma.prismaAdapter = adapter;
}

if (!adapter) {
  throw new Error(
    "[db] Missing DATABASE_URL or DIRECT_URL. Add a .env file at the capi-app project root and restart the server."
  );
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
