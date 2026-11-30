import type { Prisma } from "@prisma/client";

export default async function lockUserBalanceUpdates(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
}
