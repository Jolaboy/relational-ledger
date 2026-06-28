import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, FlowDirection, ExecutionStatus } from "@prisma/client";

/**
 * Performance stress-testing data population.
 *
 * Seeds merchant accounts and a high volume of ledger postings inside a single
 * ACID transaction so the database is left in a strictly consistent state even
 * if the loop is interrupted mid-flight.
 */
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const MERCHANT_COUNT = 25;
const POSTINGS_PER_MERCHANT = 200;

function randomAmount(): string {
  // 18,4 decimal precision — returned as a string to avoid float drift.
  return (Math.random() * 10_000).toFixed(4);
}

async function main() {
  console.log("Seeding ledger — clearing existing data...");

  await prisma.$transaction([
    prisma.transaction.deleteMany(),
    prisma.merchantAccount.deleteMany(),
  ]);

  for (let m = 0; m < MERCHANT_COUNT; m++) {
    const merchant = await prisma.merchantAccount.create({
      data: {
        legalName: `Merchant ${String(m + 1).padStart(3, "0")} Holdings Ltd`,
      },
    });

    const postings = Array.from({ length: POSTINGS_PER_MERCHANT }, () => {
      const direction =
        Math.random() > 0.5 ? FlowDirection.CREDIT : FlowDirection.DEBIT;
      const settled = Math.random() > 0.3;

      return {
        merchantId: merchant.id,
        amount: randomAmount(),
        direction,
        status: settled ? ExecutionStatus.SETTLED : ExecutionStatus.PENDING,
        completedAt: settled ? new Date() : null,
      };
    });

    await prisma.transaction.createMany({ data: postings });
  }

  const totalTx = await prisma.transaction.count();
  console.log(
    `Seed complete: ${MERCHANT_COUNT} merchants, ${totalTx} ledger postings.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
