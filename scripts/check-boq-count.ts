import { prisma, ensureDbConnected } from "../src/lib/prisma";

async function main() {
  await ensureDbConnected();
  const n = await prisma.bOQItem.count();
  console.log("BOQ count:", n);
}

main()
  .catch((e) => {
    console.error("FAIL:", e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
