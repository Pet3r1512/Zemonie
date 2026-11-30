import Charts from "@/components/Dashboard/Charts/_index";
import DashboardLayout from "@/components/Dashboard/DashboardLayout";
import Overall from "@/components/Dashboard/Overall";
import TransactionButtons from "@/components/Dashboard/Overall/TransactionsButtons";
import requireDashboardSession from "@/lib/requireDashboardSession";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/")({
  beforeLoad: requireDashboardSession,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <DashboardLayout section="Dashboard">
      <TransactionButtons />
      <Overall />
      <Charts />
    </DashboardLayout>
  );
}
