import DashboardLayout from "@/components/Dashboard/DashboardLayout";
import SettingsContainer from "@/components/Dashboard/Settings";
import requireDashboardSession from "@/lib/requireDashboardSession";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/settings")({
  beforeLoad: requireDashboardSession,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <DashboardLayout section="Settings">
      <SettingsContainer />
    </DashboardLayout>
  );
}
