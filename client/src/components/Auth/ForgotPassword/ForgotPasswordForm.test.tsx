/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation } from "@tanstack/react-query";
import { userEvent } from "@storybook/testing-library";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, it, vi } from "vitest";
import ForgotPasswordForm from "./ForgotPasswordForm";

const captcha = vi.hoisted(() => ({ token: "test-captcha-token" as string | null }));

vi.mock("@/api/users/auth/RequestPasswordReset", () => ({
  default: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

vi.mock("../Turnstile/TurnstileWidget", async () => {
  const React = await import("react");
  return {
    default: ({ onVerify }: { onVerify: (token: string) => void }) => {
      React.useEffect(() => {
        if (captcha.token) onVerify(captcha.token);
      }, [onVerify]);
      return null;
    },
  };
});

const mockUseMutation = useMutation as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  captcha.token = "test-captcha-token";
  mockUseMutation.mockImplementation(() => ({
    mutate: vi.fn(),
    isPending: false,
  }));
});

function renderForm(className?: string) {
  return render(<ForgotPasswordForm className={className} />);
}

async function fillEmail(email = "test@email.com") {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByRole("email-input"), email);
  return user;
}

function getForm() {
  const form = screen.getByRole("submit-btn").closest("form");
  if (!form) throw new Error("Form not found");
  return form;
}

describe("Rendering", () => {
  it("renders the forgot password form container", () => {
    renderForm();

    expect(screen.getByTestId("forgot-password-form-container")).toBeInTheDocument();
  });

  it("renders the email field", () => {
    renderForm();

    expect(screen.getByRole("email-input")).toBeInTheDocument();
  });

  it("renders the submit button with correct label", () => {
    renderForm();

    expect(screen.getByRole("submit-btn")).toHaveTextContent("Send Reset Link");
  });

  it("renders the sign in navigation link", () => {
    renderForm();

    const nav = screen.getByRole("signin-navigation");
    expect(nav).toBeInTheDocument();
    expect(nav.querySelector("a")).toHaveAttribute("href", "/auth/signin");
  });

  it("applies the className prop to the container", () => {
    renderForm("my-custom-class");

    expect(screen.getByTestId("forgot-password-form-container")).toHaveClass("my-custom-class");
  });
});

describe("Email validation", () => {
  it("shows an error when email is empty on submit", async () => {
    renderForm();

    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(screen.getByText("Email is required")).toBeInTheDocument();
    });
  });

  it("shows an error when the email format is invalid", async () => {
    renderForm();

    await userEvent.type(screen.getByRole("email-input"), "not-an-email");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(screen.getByText("Invalid email address")).toBeInTheDocument();
    });
  });

  it("accepts a valid email address", async () => {
    renderForm();

    await userEvent.type(screen.getByRole("email-input"), "valid@email.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(screen.queryByText("Invalid email address")).not.toBeInTheDocument();
      expect(screen.queryByText("Email is required")).not.toBeInTheDocument();
    });
  });
});

describe("Form submission", () => {
  it("calls mutate with the email and captcha token on valid submit", async () => {
    const mutateFn = vi.fn();
    mockUseMutation.mockImplementation(() => ({
      mutate: mutateFn,
      isPending: false,
    }));

    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(mutateFn).toHaveBeenCalledWith({
        email: "user@example.com",
        captchaToken: "test-captcha-token",
      });
    });
  });

  it("does not call mutate when the form is invalid", async () => {
    const mutateFn = vi.fn();
    mockUseMutation.mockImplementation(() => ({
      mutate: mutateFn,
      isPending: false,
    }));

    renderForm();
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(mutateFn).not.toHaveBeenCalled();
    });
  });

  it("shows a toast and does not call mutate when captcha is not completed", async () => {
    captcha.token = null;
    const mutateFn = vi.fn();
    mockUseMutation.mockImplementation(() => ({
      mutate: mutateFn,
      isPending: false,
    }));

    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Please complete the verification");
    });
    expect(mutateFn).not.toHaveBeenCalled();
  });

  it("disables the submit button while the mutation is pending", () => {
    mockUseMutation.mockImplementation(() => ({
      mutate: vi.fn(),
      isPending: true,
    }));

    renderForm();

    expect(screen.getByRole("submit-btn")).toBeDisabled();
  });

  it("shows a spinner and hides the label while pending", () => {
    mockUseMutation.mockImplementation(() => ({
      mutate: vi.fn(),
      isPending: true,
    }));

    renderForm();

    expect(screen.getByTestId("spinner")).toBeInTheDocument();
    expect(screen.queryByText("Send Reset Link")).not.toBeInTheDocument();
  });
});

describe("Success state", () => {
  beforeEach(() => {
    mockUseMutation.mockImplementation(({ onSuccess }: any) => ({
      mutate: () => onSuccess?.({}),
      isPending: false,
    }));
  });

  it("shows the check your inbox message after a successful request", async () => {
    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(screen.getByText("Check your inbox")).toBeInTheDocument();
    });

    expect(
      screen.getByText(
        "If an account exists for that email, a password reset link is on its way. The link expires in 1 hour.",
      ),
    ).toBeInTheDocument();
  });

  it("hides the form after a successful request", async () => {
    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(document.querySelector("form")).not.toBeInTheDocument();
    });

    expect(screen.queryByRole("email-input")).not.toBeInTheDocument();
  });

  it("renders a link back to sign in after a successful request", async () => {
    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    const backLink = await screen.findByRole("link", { name: /back to sign in/i });

    expect(backLink).toHaveAttribute("href", "/auth/signin");
  });
});

describe("Error handling", () => {
  it("shows a toast with the error message when the request fails", async () => {
    mockUseMutation.mockImplementation(({ onError }: any) => ({
      mutate: () => onError?.({ message: "Something went wrong" }),
      isPending: false,
    }));

    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Something went wrong");
    });
  });

  it("keeps the form visible after a failed request", async () => {
    mockUseMutation.mockImplementation(({ onError }: any) => ({
      mutate: () => onError?.({ message: "Something went wrong" }),
      isPending: false,
    }));

    renderForm();
    await fillEmail("user@example.com");
    fireEvent.submit(getForm());

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalled();
    });

    expect(getForm()).toBeInTheDocument();
    expect(screen.getByTestId("forgot-password-form-container")).toBeInTheDocument();
  });
});
