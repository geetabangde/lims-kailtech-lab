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
import { RoleDashboard, InstrumentCards, DirectorCards } from "./RoleDashboard";
import { HodDashboard, ExtraSection } from "./hod/HodDashboard";
import { SampleStatusPanels, SAMPLE_STATUS_IDS } from "./SampleStatusPanels";
import { PersonalSection, PERSONAL_IDS } from "./hod/PersonalSection";
import { useEffect, useState } from "react";
import axios from "utils/axios";
import { BrandPendingBanner } from "../approvals/environment-pending/Notices";

function Home() {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  // New HOD dashboard (2026-12-10): users on the backend switch-on list get the new design; the classic cards move into Extra Section (+).
  const [hodDepartments, setHodDepartments] = useState([]);
  const [hodFeatures, setHodFeatures] = useState({});

  useEffect(() => {
    async function fetchData() {
      const hodCall = axios
        .get("/dashboard/hod/departments")
        .then((r) => {
          setHodFeatures(r.data?.features || {});
          return r.data?.enabled && Array.isArray(r.data?.data) ? r.data.data : [];
        })
        .catch(() => []);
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
            window.dispatchEvent(new Event("dashboard-layout-changed"));
          } catch { /* ignore */ }
        }
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setHodDepartments(await hodCall);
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
  // Classic content unchanged; with the new HOD dashboard it sits below, collapsed, in Extra Section (+).
  // 17-Dec-2026: Testing / Calibration Sample Status search for Ruby, Sushil, Dharmendra, Rituja, Anish, Alok (other logins unchanged)
  const statusPanels = SAMPLE_STATUS_IDS.includes(Number(localStorage.getItem("userId") || 0)) ? (
    <div className="w-full mt-6 px-4 sm:px-4"><SampleStatusPanels /></div>
  ) : null;
  // 17-Dec-2026: Personal Dashboard section (all labs) for Ruby, Sushil, Anish - additional, the department dashboard is unchanged
  const personalSection = PERSONAL_IDS.includes(Number(localStorage.getItem("userId") || 0)) ? (
    <div className="w-full mt-6 px-4 sm:px-4"><PersonalSection /></div>
  ) : null;
  const PERSONAL_IN_DROPDOWN = [31, 41].includes(Number(localStorage.getItem("userId") || 0));
  // 21-Dec-2026: Anish (33) sees only the Personal Dashboard + Sample Status panels; hide previous classic sections for now
  const hideClassic = Number(localStorage.getItem("userId") || 0) === 33;
  const withHod = (classic) =>
    hodDepartments.length > 0 ? (
      <>
        <div className="w-full mt-6 px-4 sm:px-4">
          <HodDashboard departments={hodDepartments} features={hodFeatures} dashboardData={dashboardData} />
        </div>
        {/* 17-Dec-2026: Ruby (31) and Sushil (41) get the Personal Dashboard inside the dashboard dropdown (default view) - not repeated below */}
        {!PERSONAL_IN_DROPDOWN && personalSection}
        {statusPanels}
        <ExtraSection disabled>{classic}</ExtraSection>
      </>
    ) : statusPanels || personalSection ? (
      <>
        {personalSection}
        {!hideClassic && classic}
        {statusPanels}
      </>
    ) : (
      classic
    );

  // Chemist / engineer (staff) and HOD: role-wise dashboard. No Birthdays, no Calibration section,
  // no BRN Status panels, no Notifications, no Report Chemist Due, no MIS card.
  if (layout === "staff" || layout === "hod") {
    return (
      <Page title="Homepage">
        <div className="transition-content mt-5 min-h-screen w-full lg:mt-7 px-4 sm:px-4">
          <MOMTasks data={dashboardData?.mom_tasks} />
          {withHod(<RoleDashboard data={dashboardData} />)}
          {/* 2026-12-03: BRN status panels and Notifications are only for management and Dharmendra sir */}
        </div>
      </Page>
    );
  }

  // Dharmendra sir (director): cards instead of tables, no BRN panels, no Birthdays (2026-12-03).
  if (layout === "director") {
    return (
      <Page title="Homepage">
        <div className="transition-content mt-5 min-h-screen w-full lg:mt-7 px-4 sm:px-4">
          <MOMTasks data={dashboardData?.mom_tasks} />
          {withHod(
            <>
              <div className="w-full mt-6 px-4 sm:px-4">
                <InstrumentCards title="Instruments" due={dashboardData?.instruments_due} returns={role?.returns_me} />
                <DirectorCards data={dashboardData} />
              </div>
              <TaskStatistics data={dashboardData} />
            </>
          )}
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
        {withHod(
          <>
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
          </>
        )}
      </div>
    </Page>
  );
}

// Approval notice above whichever dashboard layout applies (renders nothing for others).
export default function HomeWithNotices() {
  return (
    <>
      <BrandPendingBanner />
      <Home />
    </>
  );
}
