import type { PrismaClient } from "@prisma/client";
import { readDescription, writeDescription } from "@/lib/crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backfillTransactionDescriptions } from "./backfill-encrypt";

type DescriptionRow = { id: string; description: string | null };
type FindManyArgs = { cursor?: { id: string } };
type UpdateArgs = { where: { id: string }; data: { description: string } };

function createPrismaMock(initialRows: DescriptionRow[]) {
  const rows = initialRows.map((row) => ({ ...row }));
  const findMany = vi.fn(async ({ cursor }: FindManyArgs) => {
    if (!cursor) return rows.slice(0, 100);
    const cursorIndex = rows.findIndex((row) => row.id === cursor.id);
    return rows.slice(cursorIndex + 1, cursorIndex + 101);
  });
  const update = vi.fn(async ({ where, data }: UpdateArgs) => {
    const row = rows.find((candidate) => candidate.id === where.id);
    if (!row) throw new Error(`Unknown transaction: ${where.id}`);
    row.description = data.description;
    return row;
  });

  return {
    db: { transaction: { findMany, update } } as unknown as PrismaClient,
    rows,
    findMany,
    update,
  };
}

async function encryptDescription(value: string): Promise<string> {
  const encrypted = await writeDescription(value);
  if (encrypted === undefined) throw new Error("Expected an encrypted description");
  return encrypted;
}

describe("backfillTransactionDescriptions", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("encrypts legacy plaintext once and preserves existing ciphertext and nulls", async () => {
    const existingCiphertext = await encryptDescription("Already encrypted");
    const plaintextRows = [
      { id: "plain", description: "Coffee" },
      { id: "colon", description: "Dinner: Alice" },
      { id: "empty", description: "" },
      { id: "unicode", description: "Cà phê ☕" },
    ];
    const { db, rows, update } = createPrismaMock([
      ...plaintextRows,
      { id: "encrypted", description: existingCiphertext },
      { id: "null", description: null },
    ]);

    await expect(backfillTransactionDescriptions(db)).resolves.toEqual({
      encrypted: 4,
      alreadyEncrypted: 1,
      nullDescriptions: 1,
    });

    expect(update).toHaveBeenCalledTimes(4);
    for (const original of plaintextRows) {
      const stored = rows.find((row) => row.id === original.id)?.description;
      if (stored === null || stored === undefined) {
        throw new Error(`Expected ${original.id} to be encrypted`);
      }
      await expect(readDescription(stored)).resolves.toBe(original.description);
    }
    expect(rows.find((row) => row.id === "encrypted")?.description).toBe(existingCiphertext);
    expect(rows.find((row) => row.id === "null")?.description).toBeNull();
  });

  it("does not encrypt descriptions again on an idempotent rerun", async () => {
    const { db, rows, update } = createPrismaMock([{ id: "plain", description: "Coffee" }]);

    await expect(backfillTransactionDescriptions(db)).resolves.toEqual({
      encrypted: 1,
      alreadyEncrypted: 0,
      nullDescriptions: 0,
    });
    const firstCiphertext = rows[0].description;

    await expect(backfillTransactionDescriptions(db)).resolves.toEqual({
      encrypted: 0,
      alreadyEncrypted: 1,
      nullDescriptions: 0,
    });
    expect(rows[0].description).toBe(firstCiphertext);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("stops on corrupt ciphertext without updating the row", async () => {
    const ciphertext = await encryptDescription("Coffee");
    const [ivB64, payloadB64] = ciphertext.split(":");
    const payload = Buffer.from(payloadB64, "base64");
    payload[0] ^= 0xff;
    const corruptCiphertext = `${ivB64}:${payload.toString("base64")}`;
    const { db, update } = createPrismaMock([{ id: "corrupt", description: corruptCiphertext }]);

    await expect(backfillTransactionDescriptions(db)).rejects.toThrow(
      "Transaction corrupt has a description that looks encrypted but failed authentication",
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("uses cursor batches and excludes skipped rows from the encrypted count", async () => {
    const initialRows: DescriptionRow[] = Array.from({ length: 100 }, (_, index) => ({
      id: `transaction-${index}`,
      description: `Description ${index}`,
    }));
    initialRows.push({ id: "null", description: null });
    const { db, findMany } = createPrismaMock(initialRows);

    await expect(backfillTransactionDescriptions(db)).resolves.toEqual({
      encrypted: 100,
      alreadyEncrypted: 0,
      nullDescriptions: 1,
    });
    expect(findMany).toHaveBeenCalledTimes(3);
  });
});
