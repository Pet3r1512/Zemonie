import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { trpc } from "@/lib/trpc";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("accepts a user-scoped review query key when invoking the tRPC query", async () => {
  const fetchMock = vi.fn().mockRejectedValue(new Error("stop"));
  vi.stubGlobal("fetch", fetchMock);
  const options = trpc.reviews.getMine.queryOptions();
  const queryKey = [
    options.queryKey[0],
    { ...options.queryKey[1], userId: "user-1" },
  ] as unknown as typeof options.queryKey;
  const queryFn = options.queryFn as (context: unknown) => Promise<unknown>;

  await expect(
    queryFn({
      queryKey,
      client: new QueryClient(),
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow("stop");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
