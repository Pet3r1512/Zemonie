import logOutEmail from "@/api/users/auth/LogOutEmail";
import { usePostHog } from "@posthog/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

const USER_SESSION_STORAGE_KEYS = ["isSetupDone", "currency", "globalCategories"] as const;

function clearUserSessionStorage() {
  for (const key of USER_SESSION_STORAGE_KEYS) {
    try {
      sessionStorage.removeItem(key);
    } catch (err) {
      console.error(`Failed to clear session storage key "${key}":`, err);
    }
  }
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const posthog = usePostHog();

  const logout = async () => {
    try {
      await logOutEmail();
    } catch (err) {
      console.error("Logout API failed:", err);
      toast.error("Failed to log out. Please try again.");
      return;
    }

    posthog?.capture("user_logged_out");
    posthog?.reset();
    queryClient.clear();
    clearUserSessionStorage();
    await router.navigate({ to: "/auth/signin" });
  };

  return { logout };
}
