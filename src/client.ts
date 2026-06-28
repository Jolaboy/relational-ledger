import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { readReplicas } from "@prisma/extension-read-replicas";

/**
 * Centralized Prisma client.
 *
 * Topology:
 *  - Primary (writes) is reached through the PgBouncer pool defined by
 *    DATABASE_URL via the `pg` driver adapter (Prisma 7), preventing connection
 *    throttling under write concurrency.
 *  - Reads are automatically routed to one or more replicas listed in
 *    REPLICA_URLS (comma-separated). The read-replicas extension load-balances
 *    SELECT traffic away from the primary so analytical/reporting queries never
 *    contend with transactional writes.
 *
 * The singleton guard avoids exhausting the pool during hot-reload in dev.
 */
const replicaUrls = (process.env.REPLICA_URLS ?? "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

const primaryAdapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const basePrisma = new PrismaClient({
  adapter: primaryAdapter,
  log: ["warn", "error"],
});

const prisma = replicaUrls.length
  ? basePrisma.$extends(
      readReplicas({
        replicas: replicaUrls.map(
          (connectionString) =>
            new PrismaClient({
              adapter: new PrismaPg({ connectionString }),
            })
        ),
      })
    )
  : basePrisma;

const globalForPrisma = globalThis as unknown as {
  prisma?: typeof prisma;
};

export const db = globalForPrisma.prisma ?? prisma;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

export default db;
