import logOutEmail from "@/api/users/auth/LogOutEmail";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

const USER_SESSION_STORAGE_KEYS = ["isSetupDone", "currency", "globalCategories"] as const;

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const logout = async () => {
    try {
      await logOutEmail();
    } catch (err) {
      console.error("Logout API failed:", err);
      toast.error("Failed to log out. Please try again.");
      return;
    }

    queryClient.clear();
    for (const key of USER_SESSION_STORAGE_KEYS) {
      sessionStorage.removeItem(key);
    }
    await router.navigate({ to: "/auth/signin" });
  };

  return { logout };
}
