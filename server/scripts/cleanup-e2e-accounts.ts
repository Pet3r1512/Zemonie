import prisma from "../src/lib/prisma";
import { cleanupE2eAccounts } from "../src/lib/cleanupE2eAccounts";

async function main() {
  const deletedAccounts = await cleanupE2eAccounts();
  console.info(`Cleaned up ${deletedAccounts} E2E account(s).`);
}

main()
  .catch((error: unknown) => {
    console.error("E2E account cleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(() => (process.env.E2E_CLEANUP_ENABLED === "true" ? prisma.$disconnect() : undefined));
