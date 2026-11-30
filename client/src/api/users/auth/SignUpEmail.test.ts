import { beforeEach, describe, expect, it, vi } from "vitest";

const { signUpEmail } = vi.hoisted(() => ({ signUpEmail: vi.fn() }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signUp: { email: signUpEmail } },
}));

import SignUpEmail from "./SignUpEmail";

const credentials = {
  email: "user@example.com",
  name: "Test User",
  password: "Password123",
  confirmPassword: "Password123",
  terms: true,
  captchaToken: "captcha-token",
};

describe("SignUpEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes signup errors and preserves their code for the form", async () => {
    signUpEmail.mockResolvedValue({
      data: null,
      error: {
        status: 422,
        code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
        message: "Email already exists",
      },
    });

    const error = await SignUpEmail(credentials).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      message: "Email already exists",
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    });
  });

  it("returns a user-friendly rate-limit message", async () => {
    signUpEmail.mockResolvedValue({
      data: null,
      error: { status: 429, message: "Too many requests", retryAfter: 30 },
    });

    await expect(SignUpEmail(credentials)).rejects.toThrow(
      "Too many attempts. Please try again in 30 seconds.",
    );
  });
});
