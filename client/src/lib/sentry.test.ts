import { describe, expect, it } from "vitest";
import { isSensitiveAuthUrl, scrubSensitiveUrl } from "./sentry";

describe("isSensitiveAuthUrl", () => {
  it("detects reset tokens on auth pages", () => {
    expect(isSensitiveAuthUrl("/auth/forget-password?token=secret")).toBe(true);
  });

  it("detects other token-bearing auth callbacks", () => {
    expect(isSensitiveAuthUrl("/auth/callback?code=secret")).toBe(true);
    expect(isSensitiveAuthUrl("/auth/callback?access_token=secret")).toBe(true);
    expect(isSensitiveAuthUrl("/auth/callback?refresh_token=secret")).toBe(true);
  });

  it("ignores auth pages without sensitive query params", () => {
    expect(isSensitiveAuthUrl("/auth/forget-password?error=expired")).toBe(false);
  });

  it("ignores non-auth pages", () => {
    expect(isSensitiveAuthUrl("/dashboard?token=secret")).toBe(false);
  });
});

describe("scrubSensitiveUrl", () => {
  it("removes sensitive query params", () => {
    expect(
      scrubSensitiveUrl(
        "https://zemonie.app/auth/forget-password?token=secret&error=expired&access_token=secret",
      ),
    ).toBe("https://zemonie.app/auth/forget-password?error=expired");
  });

  it("preserves clean URLs", () => {
    const url = "https://zemonie.app/auth/forget-password?error=expired";
    expect(scrubSensitiveUrl(url)).toBe(url);
  });

  it("preserves non-sensitive query params and hashes", () => {
    expect(scrubSensitiveUrl("/auth/forget-password?token=secret&error=expired#form")).toBe(
      `${window.location.origin}/auth/forget-password?error=expired#form`,
    );
  });
});
