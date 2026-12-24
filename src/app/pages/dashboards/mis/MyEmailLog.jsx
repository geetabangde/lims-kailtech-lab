// Email Log (sidebar) - the e-mails the signed-in user sent themselves (report / invoice dispatch), with the same detail as the MIS Email Log tab.
// Server: GET /mis/my-email-log (MisController::myEmailLog) returns only rows where sent_by = the logged-in user.
import { Page } from "components/shared/Page";
import { EmailLogTab } from "./Mis22";
import { MyBrandChanges } from "../approvals/environment-pending/Notices";

// 24-Dec-2026: top management (Ruby 31, Sushil 41) see the same log as the MIS Email Log tab (all senders); others see their own.
const ALL_EMAIL_IDS = [31, 41];

export default function MyEmailLog() {
  const seesAll = ALL_EMAIL_IDS.includes(Number(localStorage.getItem("userId") || 0));
  return (
    <Page title="Email Log">
      <div className="p-4 sm:p-6 space-y-3">
        <h2 className="text-lg font-bold text-[#18457c]">Email Log</h2>
        {seesAll ? <EmailLogTab /> : (
          <EmailLogTab
            endpoint="/mis/my-email-log"
            intro="The report / invoice emails you have sent from the LIMS: to whom, what was attached and the result. Click a row for the full detail."
          />
        )}
        <MyBrandChanges />
      </div>
    </Page>
  );
}
