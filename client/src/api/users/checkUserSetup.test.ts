import { SERVER_URL } from "@/constant/auth";
import { afterEach, describe, expect, it, vi } from "vitest";
import checkUserSetup from "./checkUserSetup";

describe("checkUserSetup", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancels the credentialed setup request when the caller aborts", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), {
            once: true,
          });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = checkUserSetup(controller.signal);

    expect(fetchMock).toHaveBeenCalledWith(`${SERVER_URL}/api/users/me`, {
      credentials: "include",
      signal: controller.signal,
    });
    controller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });

  it("still returns the setup status when called without a signal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ isSetupDone: false })));

    await expect(checkUserSetup()).resolves.toEqual({ isSetupDone: false });
  });
});
