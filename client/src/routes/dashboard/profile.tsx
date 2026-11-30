import DashboardLayout from "@/components/Dashboard/DashboardLayout";
import ProfilePage from "@/components/Dashboard/Profile";
import requireDashboardSession from "@/lib/requireDashboardSession";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/profile")({
  beforeLoad: requireDashboardSession,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <DashboardLayout section="Profile">
      <ProfilePage />
    </DashboardLayout>
  );
}
