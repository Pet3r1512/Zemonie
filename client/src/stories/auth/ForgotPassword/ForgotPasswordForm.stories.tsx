import ForgotPasswordForm from "@/components/Auth/ForgotPassword/ForgotPasswordForm";
import { expect } from "@storybook/jest";
import { Meta, StoryObj } from "@storybook/react-vite";
import { fireEvent, userEvent, waitFor, within } from "@storybook/testing-library";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

const meta: Meta<typeof ForgotPasswordForm> = {
  component: ForgotPasswordForm,
  decorators: [
    () => (
      <QueryClientProvider client={queryClient}>
        <ForgotPasswordForm />
      </QueryClientProvider>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof ForgotPasswordForm>;

export const DefaultForm: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    expect(canvas.getByTestId("forgot-password-form-container")).toBeInTheDocument();

    expect(canvas.getByText("Forgot your password?")).toBeInTheDocument();

    expect(canvas.getByRole("email-input")).toBeInTheDocument();

    const submitBtn = canvas.getByRole("submit-btn");
    expect(submitBtn).toBeInTheDocument();
    expect(submitBtn.textContent).toBe("Send Reset Link");

    const signinNav = canvas.getByRole("signin-navigation");
    expect(signinNav).toBeInTheDocument();
    expect(signinNav.querySelector("a")).toHaveAttribute("href", "/auth/signin");
  },
};

export const ValidEmailForm: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const emailInp = canvas.getByRole("email-input");
    await userEvent.type(emailInp, "exampleemail@gmail.com");
    await userEvent.tab();

    expect(canvas.queryAllByTestId("form-error-msg").length).toBe(0);
  },
};

export const InvalidEmailForm: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const emailInp = canvas.getByRole("email-input");
    await userEvent.type(emailInp, "invalidemail");
    await userEvent.tab();

    const form = canvasElement.querySelector("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(canvas.getByText("Invalid email address")).toBeInTheDocument();
    });
  },
};

export const EmptyEmailForm: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const form = canvasElement.querySelector("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(canvas.getByText("Email is required")).toBeInTheDocument();
    });
  },
};
