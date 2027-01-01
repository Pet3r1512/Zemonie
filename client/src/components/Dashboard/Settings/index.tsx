import ThemeToggle from "@/components/ThemeToggle";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Lock, Settings } from "lucide-react";
import Security from "./Security";
import { Separator } from "@/components/ui/separator";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export default function SettingsContainer() {
  const { t } = useTranslation();
  const [latestTab, setLatestTab] = useState<string>("");

  useEffect(() => {
    localStorage.setItem("latestSettingsTab", latestTab);
  }, [latestTab]);

  return (
    <Card className="p-5 h-auto lg:min-h-[50vh]">
      <Tabs
        defaultValue={localStorage.getItem("latestSettingsTab") || "security"}
        orientation="vertical"
        className="flex flex-col md:flex-row gap-6"
      >
        <TabsList className="flex flex-row md:flex-col h-full lg:min-h-full w-full md:w-48 justify-start items-stretch bg-transparent p-0 gap-2">
          <TabsTrigger
            value="security"
            onClick={() => {
              setLatestTab("security");
            }}
            className="justify-start gap-2 rounded-[10px] border border-transparent px-4 py-3 data-[state=active]:border-primary/30 data-[state=active]:bg-primary/12 data-[state=active]:text-primary dark:data-[state=active]:text-[#ff9a3d]"
          >
            <Lock className="h-4 w-4" />
            <span>{t("dashboard.settings.security")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="preferences"
            onClick={() => {
              setLatestTab("preferences");
            }}
            className="justify-start gap-2 rounded-[10px] border border-transparent px-4 py-3 data-[state=active]:border-primary/30 data-[state=active]:bg-primary/12 data-[state=active]:text-primary dark:data-[state=active]:text-[#ff9a3d]"
          >
            <Settings className="h-4 w-4" />
            <span>{t("dashboard.settings.preferences.appPreferences")}</span>
          </TabsTrigger>
        </TabsList>
        <div className="flex-1 min-w-0">
          <TabsContent value="security" className="mt-0">
            <Security />
          </TabsContent>
          <TabsContent value="preferences" className="mt-0 space-y-5">
            <p className="font-display font-bold text-gray-900 lg:text-lg dark:text-white">
              {t("dashboard.settings.preferences.appPreferences")}
            </p>
            <Separator className="dark:bg-white/12 md:max-w-xl lg:max-w-2xl" />
            <div className="flex items-center justify-between md:max-w-xl lg:max-w-2xl px-6 md:px-10">
              <p>{t("dashboard.settings.preferences.theme")}</p>
              <ThemeToggle />
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </Card>
  );
}
