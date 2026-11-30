import DashboardLayout from "@/components/Dashboard/DashboardLayout";
import ExpensesOverallContainer from "@/components/Dashboard/Details/ExpensesOverallContainer";
import DetailTableContainer from "@/components/Dashboard/Details/tables/DetailTableContainer";
import requireDashboardSession from "@/lib/requireDashboardSession";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/expenses")({
  beforeLoad: requireDashboardSession,
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <DashboardLayout section="Expenses" sectionDesc="Track and manage your spending">
      <ExpensesOverallContainer />
      <DetailTableContainer option="onlyExpense" />
    </DashboardLayout>
  );
}
