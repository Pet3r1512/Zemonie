import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useSession } = vi.hoisted(() => ({ useSession: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({ authClient: { useSession } }));

import useFetchUser from "./useFetchUser";

describe("useFetchUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the current session user's ID", () => {
    useSession.mockReturnValue({ data: { user: { id: "user-123" } } });

    const { result } = renderHook(() => useFetchUser());

    expect(result.current).toBe("user-123");
    expect(useSession).toHaveBeenCalledOnce();
  });

  it("returns undefined while no session is available", () => {
    useSession.mockReturnValue({ data: null });

    const { result } = renderHook(() => useFetchUser());

    expect(result.current).toBeUndefined();
  });
});
