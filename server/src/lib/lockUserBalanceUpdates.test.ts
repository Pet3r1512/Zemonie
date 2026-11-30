import { describe, expect, it, vi } from "vitest";

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));

import lockUserBalanceUpdates from "./lockUserBalanceUpdates";

describe("lockUserBalanceUpdates", () => {
  it("locks the user row within the caller's transaction", async () => {
    await lockUserBalanceUpdates({ $queryRaw: queryRaw } as never, "user-1");

    const [query, userId] = queryRaw.mock.calls[0];
    expect(query.join("")).toContain('FROM "user"');
    expect(query.join("")).toContain("FOR UPDATE");
    expect(userId).toBe("user-1");
  });
});
