import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({ user: { findFirst: vi.fn() } }));

vi.mock("./prisma", () => ({ default: prismaMock }));

import { requireSignInAccount } from "./requireSignInAccount";

describe("requireSignInAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows sign-in to proceed when the account exists, ignoring email case", async () => {
    prismaMock.user.findFirst.mockResolvedValue({ id: "user-1" });

    await expect(requireSignInAccount(" User@Example.com ")).resolves.toBeUndefined();
    expect(prismaMock.user.findFirst).toHaveBeenCalledWith({
      where: { email: { equals: "User@Example.com", mode: "insensitive" } },
      select: { id: true },
    });
  });

  it("returns the explicit account-not-found API error for unknown emails", async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    const error = await requireSignInAccount("missing@example.com").catch((err: unknown) => err);

    expect(error).toMatchObject({
      body: { code: "ACCOUNT_NOT_FOUND", message: "Account not found" },
    });
  });
});
