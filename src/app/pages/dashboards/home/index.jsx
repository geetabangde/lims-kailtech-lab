import { Page } from "components/shared/Page";
import { SplashScreen } from "components/template/SplashScreen";


import { NotificationTable } from "./NotificationTable";
import { PendingInstrumentsTable } from "./PendingInstrumentsTable";
import { BirthdaysWidget } from "./BirthdaysWidget";
import { MasterInstrumentsTable } from "./MasterInstrumentsTable";
import { ReportChemistsTable } from "./ReportChemistsTable";
import { TaskStatistics } from "./TaskStatistics";
import { BrnStatusPanels } from "./BrnStatusPanels";
import { MOMTasks } from "./MOMTasks";
import { RoleDashboard, InstrumentCards } from "./RoleDashboard";
import { useEffect, useState } from "react";
import axios from "utils/axios";

export default function Home() {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const token = localStorage.getItem("authToken");
        const response = await axios.get("/dashboard/get-dashboard", {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        if (response.data && response.data.success) {
          setDashboardData(response.data.data);
          // Dashboard Management 2026-12-03: remembered so the sidebar can hide MIS for chemists / engineers
          try {
            localStorage.setItem("dashboardLayout", response.data.data?.role_dashboard?.layout || "default");
          } catch { /* ignore */ }
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, []);

  if (isLoading) {
    return <SplashScreen />;
  }

  const role = dashboardData?.role_dashboard;
  const layout = role?.layout || "default";

  // Chemist / engineer (staff) and HOD: role-wise dashboard. No Birthdays, no Calibration section,
  // no Calibration BRN Status, no Report Chemist Due, no MIS card.
  if (layout === "staff" || layout === "hod") {
    return (
      <Page title="Homepage">
        <div className="transition-content mt-5 min-h-screen w-full lg:mt-7 px-4 sm:px-4">
          <MOMTasks data={dashboardData?.mom_tasks} />
          <RoleDashboard data={dashboardData} />
          <BrnStatusPanels hideCalibration />
          <div className="mt-4 grid grid-cols-12 gap-4 sm:mt-5 sm:gap-5 lg:mt-6 lg:gap-6">
            <NotificationTable data={dashboardData?.notifications} />
          </div>
        </div>
      </Page>
    );
  }

  // Dharmendra sir (director): the classic full page without Birthdays. Ruby / Sushil (management): the classic page with Birthdays.
  // Both get the two instrument cards on top. Everybody else (layout "default") sees exactly today's page.
  // Birthdays: Ruby / Sushil / Lab Head only. BRN panels + Notifications: management and Dharmendra only
  // (everybody else on the classic page, "default", loses them - user decision 2026-12-03).
  const showBirthdays = layout === "management";
  const showPanels = layout === "director" || layout === "management";
  const extraCards = layout === "director" || layout === "management";

  return (
    <Page title="Homepage">
      <div className="transition-content mt-5 min-h-screen w-full lg:mt-7 px-4 sm:px-4">
        <MOMTasks data={dashboardData?.mom_tasks} />
        {extraCards && (
          <div className="w-full mt-6 px-4 sm:px-4">
            <InstrumentCards title="Instruments" due={dashboardData?.instruments_due} returns={role?.returns_me} />
          </div>
        )}
        <TaskStatistics data={dashboardData} />
        {showPanels && <BrnStatusPanels />}
        <div className="mt-4 grid grid-cols-12 gap-4 sm:mt-5 sm:gap-5 lg:mt-6 lg:gap-6">
          {showPanels && <NotificationTable data={dashboardData?.notifications} />}
          <PendingInstrumentsTable data={dashboardData?.pending_instruments} />
          <div className="col-span-12 flex flex-col gap-4 sm:gap-5 lg:gap-6">
            <MasterInstrumentsTable />
            <ReportChemistsTable />
            {showBirthdays && <BirthdaysWidget data={dashboardData?.birthdays} />}
          </div>
        </div>
      </div>
    </Page>
  );
}
