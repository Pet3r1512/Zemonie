import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInEmail } = vi.hoisted(() => ({ signInEmail: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signIn: { email: signInEmail } },
}));

import SignInEmail from "./SignInEmail";

describe("SignInEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("surfaces the server's account-not-found message", async () => {
    signInEmail.mockResolvedValue({
      data: null,
      error: { status: 404, code: "ACCOUNT_NOT_FOUND", message: "Account not found" },
    });

    await expect(
      SignInEmail({
        email: "missing@example.com",
        password: "Password123",
        captchaToken: "captcha",
      }),
    ).rejects.toThrow("Account not found");
  });

  it("passes the Turnstile token to Better Auth", async () => {
    signInEmail.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });

    await SignInEmail({
      email: "user@example.com",
      password: "Password123",
      captchaToken: "captcha-token",
    });

    expect(signInEmail).toHaveBeenCalledWith(
      { email: "user@example.com", password: "Password123" },
      { headers: { "x-captcha-response": "captcha-token" } },
    );
  });
});
