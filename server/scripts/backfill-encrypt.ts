import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

const ALG = "aes-256-gcm";
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, "base64");

const toB64 = (buf: Buffer) => buf.toString("base64");

function encryptValue(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALG, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${toB64(iv)}:${toB64(Buffer.concat([encrypted, tag]))}`;
}

function decryptDescriptionIfEncrypted(stored: string): string | undefined {
  const [ivB64, payloadB64, ...extraParts] = stored.split(":");
  if (!ivB64 || !payloadB64 || extraParts.length > 0) return undefined;

  const iv = Buffer.from(ivB64, "base64");
  const payload = Buffer.from(payloadB64, "base64");
  const isCanonicalEnvelope =
    toB64(iv) === ivB64 &&
    toB64(payload) === payloadB64 &&
    iv.length === 12 &&
    payload.length >= 16;
  if (!isCanonicalEnvelope) return undefined;

  const encrypted = payload.subarray(0, payload.length - 16);
  const tag = payload.subarray(payload.length - 16);
  const decipher = createDecipheriv(ALG, KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

async function backfillTransactions(prisma: PrismaClient) {
  const BATCH = 100;
  let cursor: string | undefined;
  let total = 0;

  while (true) {
    const rows = await prisma.transaction.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      where: { amount: { not: { contains: ":" } } },
      select: { id: true, amount: true },
    });

    if (rows.length === 0) break;

    for (const row of rows) {
      await prisma.transaction.update({
        where: { id: row.id },
        data: { amount: encryptValue(row.amount) },
      });
    }

    total += rows.length;
    cursor = rows[rows.length - 1].id;
    console.log(`Transactions: encrypted ${total} rows, last id: ${cursor}`);
  }

  return total;
}

async function backfillBalances(prisma: PrismaClient) {
  const BATCH = 100;
  let cursor: string | undefined;
  let total = 0;

  while (true) {
    const rows = await prisma.balance.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      where: { amount: { not: { contains: ":" } } },
      select: { id: true, amount: true },
    });

    if (rows.length === 0) break;

    for (const row of rows) {
      await prisma.balance.update({
        where: { id: row.id },
        data: { amount: encryptValue(row.amount) },
      });
    }

    total += rows.length;
    cursor = rows[rows.length - 1].id;
    console.log(`Balances: encrypted ${total} rows, last id: ${cursor}`);
  }

  return total;
}

async function backfillBudgets(prisma: PrismaClient) {
  const BATCH = 100;
  let cursor: string | undefined;
  let total = 0;

  while (true) {
    const rows = await prisma.budget.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      where: { amount: { not: { contains: ":" } } },
      select: { id: true, amount: true },
    });

    if (rows.length === 0) break;

    for (const row of rows) {
      await prisma.budget.update({
        where: { id: row.id },
        data: { amount: encryptValue(row.amount) },
      });
    }

    total += rows.length;
    cursor = rows[rows.length - 1].id;
    console.log(`Budgets: encrypted ${total} rows, last id: ${cursor}`);
  }

  return total;
}

export async function backfillTransactionDescriptions(prisma: PrismaClient) {
  const BATCH = 100;
  let cursor: string | undefined;
  let encrypted = 0;
  let alreadyEncrypted = 0;
  let nullDescriptions = 0;

  while (true) {
    const rows = await prisma.transaction.findMany({
      take: BATCH,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, description: true },
    });

    if (rows.length === 0) break;

    for (const row of rows) {
      if (row.description === null) {
        nullDescriptions++;
        continue;
      }

      let decrypted: string | undefined;
      try {
        decrypted = decryptDescriptionIfEncrypted(row.description);
      } catch {
        throw new Error(
          `Transaction ${row.id} has a description that looks encrypted but failed authentication`,
        );
      }

      if (decrypted !== undefined) {
        alreadyEncrypted++;
        continue;
      }

      await prisma.transaction.update({
        where: { id: row.id },
        data: { description: encryptValue(row.description) },
      });
      encrypted++;
    }

    cursor = rows[rows.length - 1].id;
    console.log(
      `Transaction descriptions: encrypted ${encrypted}, already encrypted ${alreadyEncrypted}, null ${nullDescriptions}, last id: ${cursor}`,
    );
  }

  return { encrypted, alreadyEncrypted, nullDescriptions };
}

async function main() {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL! });
  const prisma = new PrismaClient({ adapter });

  try {
    console.log("Starting backfill encryption...");

    const txCount = await backfillTransactions(prisma);
    const balanceCount = await backfillBalances(prisma);
    const budgetCount = await backfillBudgets(prisma);
    const descriptionCounts = await backfillTransactionDescriptions(prisma);

    console.log(
      `\nDone! Encrypted ${txCount} transaction amounts, ${balanceCount} balances, ${budgetCount} budgets, and ${descriptionCounts.encrypted} descriptions. Skipped ${descriptionCounts.alreadyEncrypted} encrypted and ${descriptionCounts.nullDescriptions} null descriptions.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Backfill failed:", error);
    process.exit(1);
  });
}
