import { describe, expect, it, vi } from "vitest";
import { isSensitiveAuthUrl, resumeReplay, scrubSensitiveUrl } from "./sentry";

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

const createReplay = () => ({ start: vi.fn(), startBuffering: vi.fn() });

describe("resumeReplay", () => {
  it("resumes full recording for a replay that was recording the session", () => {
    const replay = createReplay();
    resumeReplay(replay, "session", 0.1, () => 0.99);
    expect(replay.start).toHaveBeenCalledOnce();
    expect(replay.startBuffering).not.toHaveBeenCalled();
  });

  it("resumes error-only buffering for a replay that was buffering", () => {
    const replay = createReplay();
    resumeReplay(replay, "buffer", 0.1, () => 0);
    expect(replay.startBuffering).toHaveBeenCalledOnce();
    expect(replay.start).not.toHaveBeenCalled();
  });

  it("samples a replay suppressed from the first page load at the session rate", () => {
    const sampledIn = createReplay();
    resumeReplay(sampledIn, undefined, 0.1, () => 0.05);
    expect(sampledIn.start).toHaveBeenCalledOnce();

    const sampledOut = createReplay();
    resumeReplay(sampledOut, undefined, 0.1, () => 0.5);
    expect(sampledOut.startBuffering).toHaveBeenCalledOnce();
    expect(sampledOut.start).not.toHaveBeenCalled();
  });
});
