import { authClient } from "@/lib/auth-client";
import { redirect } from "@tanstack/react-router";

export default async function requireDashboardSession() {
  const session = await authClient.getSession();
  if (!session?.data?.session) {
    throw redirect({ to: "/auth/signin" });
  }
}
