import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, authMock } = vi.hoisted(() => ({
  prismaMock: { category: { findFirst: vi.fn(), create: vi.fn(), findMany: vi.fn() } },
  authMock: { api: { getSession: vi.fn() } },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));

import { categoriesRouter } from "./categories";

const caller = () =>
  categoriesRouter.createCaller({
    req: new Request("http://localhost/api/trpc", { headers: { cookie: "session=test" } }),
    resHeaders: new Headers(),
    auth: authMock as never,
  } as never);

describe("default category seeding authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects anonymous seed requests before accessing category data", async () => {
    authMock.api.getSession.mockResolvedValue(null);

    await expect(caller().seedDefaultCategories()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });

    expect(prismaMock.category.findFirst).not.toHaveBeenCalled();
    expect(prismaMock.category.create).not.toHaveBeenCalled();
  });

  it("allows an authenticated request to safely find seeded categories", async () => {
    authMock.api.getSession.mockResolvedValue({ user: { id: "user-1" } });
    prismaMock.category.findFirst.mockResolvedValue({ id: 1 });

    await expect(caller().seedDefaultCategories()).resolves.toEqual({
      ok: true,
      created: 0,
      existed: 21,
      total: 21,
    });
    expect(prismaMock.category.findFirst).toHaveBeenCalledTimes(21);
  });
});
