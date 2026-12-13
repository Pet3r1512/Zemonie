import {
  decryptValue,
  encryptValue,
  readAmount,
  readDescription,
  writeAmount,
  writeDescription,
} from "@/lib/crypto";
import { describe, expect, it } from "vitest";

describe("encryptValue / decryptValue (string round-trip)", () => {
  it.each([["20.99"], ["1025.49"], ["50.000"], ["75.000.000"], [""]])(
    "preserves the string %j through encrypt -> decrypt",
    async (value) => {
      const encrypted = await encryptValue(value);
      const decrypted = await decryptValue(encrypted);

      expect(decrypted).toBe(value);
    },
  );
});

describe("writeDescription / readDescription", () => {
  it.each([["Coffee"], [""], ["Dinner: Alice"], ["Cà phê ☕"], ["a".repeat(100)]])(
    "preserves the description %j through write -> read",
    async (description) => {
      const stored = await writeDescription(description);
      if (stored === undefined) throw new Error("Expected an encrypted description");

      await expect(readDescription(stored)).resolves.toBe(description);
    },
  );

  it("preserves null when reading", async () => {
    await expect(readDescription(null)).resolves.toBeNull();
  });

  it("preserves undefined when writing", async () => {
    await expect(writeDescription(undefined)).resolves.toBeUndefined();
  });
});

describe("writeAmount / readAmount (number round-trip)", () => {
  describe("AUD / USD amounts (decimals)", () => {
    it.each([[20.99], [1025.49], [0], [0.01], [1000000.5]])(
      "restores the number %d after write -> read",
      async (amount) => {
        const stored = await writeAmount(amount);
        const restored = await readAmount(stored);

        expect(restored).toBe(amount);
      },
    );
  });

  describe("VND amounts (whole numbers)", () => {
    it.each([[50000], [75000000], [0]])(
      "restores the number %d after write -> read",
      async (amount) => {
        const stored = await writeAmount(amount);
        const restored = await readAmount(stored);

        expect(restored).toBe(amount);
      },
    );
  });
});

describe("IV (Initialisation Vector) uniqueness", () => {
  it("produces different ciphertext but same plaintext for identical input", async () => {
    const amount = "20.99";
    const firstEncryption = await encryptValue(amount);
    const secondEncryption = await encryptValue(amount);
    const firstDecryption = await decryptValue(firstEncryption);
    const secondDecryption = await decryptValue(secondEncryption);

    expect(firstEncryption).not.toBe(secondEncryption);
    expect(firstDecryption).toBe(amount);
    expect(secondDecryption).toBe(amount);
  });
});

describe("tamper detection (AES-GCM authentication)", () => {
  it("rejects well-formed base64 that is not a real IV/ciphertext", async () => {
    await expect(decryptValue("AAAA:BBBB")).rejects.toThrow();
  });

  it("rejects input with no IV/ciphertext separator", async () => {
    await expect(decryptValue("notvalid")).rejects.toThrow();
  });

  it("rejects ciphertext whose bytes have been modified", async () => {
    const encrypted = await encryptValue("20.99");
    const [ivB64, cipherB64] = encrypted.split(":");

    const cipherBytes = Uint8Array.from(atob(cipherB64), (c) => c.charCodeAt(0));
    cipherBytes[0] ^= 0xff;
    const tamperedCipherB64 = btoa(String.fromCharCode(...cipherBytes));

    await expect(decryptValue(`${ivB64}:${tamperedCipherB64}`)).rejects.toThrow();
  });

  it("rejects when the IV has been modified", async () => {
    const encrypted = await encryptValue("20.99");
    const [ivB64, cipherB64] = encrypted.split(":");

    const ivBytes = Uint8Array.from(atob(ivB64), (c) => c.charCodeAt(0));
    ivBytes[0] ^= 0xff;
    const tamperedIvB64 = btoa(String.fromCharCode(...ivBytes));

    await expect(decryptValue(`${tamperedIvB64}:${cipherB64}`)).rejects.toThrow();
  });
});
