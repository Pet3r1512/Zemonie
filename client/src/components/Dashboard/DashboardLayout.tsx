import getGlobalCategories from "@/api/categories/getGlobalCategories";
import checkUserSetup from "@/api/users/checkUserSetup";
import { Toaster } from "@/components/ui/sonner";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { authClient } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ReactNode, useEffect } from "react";
import { useTranslation } from "react-i18next";
import LoadingScreen from "../Layout/LoadingScreen";
import { AppSidebar } from "../ui/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "../ui/sidebar";
import AccountSetupForm from "./Setup/AccountSetupForm";
import AvatarSprites from "./Setup/AvatarSprites";
import { toast } from "sonner";

const SETUP_CACHE_KEY = "isSetupDone";

function getCachedSetupStatus(): boolean {
  return sessionStorage.getItem(SETUP_CACHE_KEY) === "true";
}

function setCachedSetupStatus(done: boolean) {
  if (done) {
    sessionStorage.setItem(SETUP_CACHE_KEY, "true");
  } else {
    sessionStorage.removeItem(SETUP_CACHE_KEY);
  }
}

export default function DashboardLayout({
  children,
  section,
  sectionDesc,
}: {
  children: ReactNode;
  section?: string;
  sectionDesc?: string;
}) {
  const sessionQuery = authClient.useSession();
  const userPreferences = useUserPreferences();
  const { t } = useTranslation();
  const avatar = userPreferences.data?.preferences?.avatar ?? "fox";
  const userName = sessionQuery.data?.user.name ?? "there";

  const getGlobalCategoriesQuery = useQuery({
    queryKey: ["globalCategories"],
    queryFn: () => getGlobalCategories(),
    enabled: !sessionStorage.getItem("globalCategories"),
    staleTime: 60 * 60 * 1000,
  });

  const setupQuery = useQuery({
    queryKey: ["userSetupStatus"],
    queryFn: async ({ signal }) => {
      const result = await checkUserSetup(signal);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      setCachedSetupStatus(result.isSetupDone);
      return result;
    },
    enabled: !!sessionQuery.data?.user.id,
    staleTime: 30 * 60 * 1000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
  });

  const isCachedSetupDone = getCachedSetupStatus();

  useEffect(() => {
    if (setupQuery.isError) {
      toast.error(t("dashboard.layout.setupCheckFailed"), {
        description: t("dashboard.layout.setupCheckFailedDesc"),
      });
    }
  }, [setupQuery.isError, t]);

  if (!getGlobalCategoriesQuery.isLoading && getGlobalCategoriesQuery.data) {
    sessionStorage.setItem(
      "globalCategories",
      JSON.stringify(getGlobalCategoriesQuery.data.globalCategories.globalCategories),
    );
  }

  if (!userPreferences.isLoading) {
    sessionStorage.setItem("currency", userPreferences.data?.preferences?.currency?.toString());
  }

  const dashboard = (
    <SidebarProvider className="bg-white dark:bg-dark-bg">
      <AvatarSprites />
      <AppSidebar />
      <main className="w-full max-w-7xl mx-auto flex flex-col flex-1 p-3.5 md:p-8 h-dvh overflow-hidden relative bg-white dark:bg-dark-bg">
        <div className="space-y-3 shrink-0 bg-white dark:bg-dark-bg mb-6">
          <div className="flex items-center justify-between gap-3">
            <SidebarTrigger />
            <Link
              to="/dashboard/profile"
              className="flex min-w-0 translate-y-1 items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pr-1 pl-3 text-left shadow-xs transition-colors hover:bg-gray-50 focus-visible:ring-[#C2410C] focus-visible:ring-[3px] focus-visible:outline-none md:gap-2.5 md:py-1.5 md:pr-1.5 md:pl-3.5 dark:border-white/12 dark:bg-white/5 dark:hover:bg-white/8 dark:focus-visible:ring-[#ff7900]"
            >
              <span className="truncate text-xs font-semibold text-gray-900 md:text-sm dark:text-white">
                {t("dashboard.layout.welcome", { name: userName })}
              </span>
              <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-primary to-secondary md:size-9">
                <svg className="size-8 md:size-9" viewBox="0 0 100 100" aria-hidden="true">
                  <use href={`#avatar-${avatar}`} />
                </svg>
              </span>
            </Link>
          </div>
          <p className="font-display font-bold tracking-[-0.03em] text-2xl md:text-3xl lg:text-4xl text-gray-900 dark:text-white">
            {section}
          </p>
          <p className="text-gray-600 dark:text-gray-400 text-sm md:text-base">{sectionDesc}</p>
        </div>
        <div className="flex-1 min-h-0 flex flex-col gap-y-6 overflow-y-auto overscroll-contain no-scrollbar">
          {children}
        </div>
      </main>
      <Toaster richColors />
    </SidebarProvider>
  );

  if (sessionQuery.isPending) {
    return <LoadingScreen />;
  }

  // Fast path: cached setup status avoids a flash
  if (isCachedSetupDone) {
    return dashboard;
  }

  // Setup query still loading – keep showing loading screen
  if (setupQuery.isPending) {
    return <LoadingScreen />;
  }

  // Setup query errored
  if (setupQuery.isError) {
    // If the user has completed setup before (cached), optimistically show the dashboard
    if (isCachedSetupDone) {
      return dashboard;
    }
    // Otherwise show an error state instead of bypassing setup
    return (
      <div className="w-screen h-screen flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md">
          <p className="text-lg font-semibold text-destructive">
            {t("dashboard.layout.unableToVerify")}
          </p>
          <p className="text-sm text-muted-foreground">{t("dashboard.layout.setupErrorDesc")}</p>
          <div className="flex gap-2 justify-center">
            <button
              type="button"
              className="rounded-full bg-[linear-gradient(135deg,#ff9d33_0%,#ff7900_55%,#ff6200_100%)] px-4 py-2 text-sm font-semibold text-[#1a0c00] cursor-pointer hover:brightness-110"
              onClick={() => setupQuery.refetch()}
            >
              {t("dashboard.layout.retry")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Query resolved: show setup form only when the server confirms
  // the user hasn't completed setup yet
  if (!setupQuery.data?.isSetupDone) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-transparent absolute">
        <AccountSetupForm />
      </div>
    );
  }

  return dashboard;
}
