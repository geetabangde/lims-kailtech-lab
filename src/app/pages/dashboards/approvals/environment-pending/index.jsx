import { Page } from "components/shared/Page";
import BrandChangeList, { useBrandChangeMe } from "./BrandChangeList";

export default function EnvironmentPending() {
  const me = useBrandChangeMe();
  return (
    <Page title="Environment Pending">
      <div className="space-y-3 p-4 sm:p-6">
        <h2 className="text-lg font-bold text-[#18457c]">{me?.is_approver ? "Environment Pending" : "My Brand/Source changes"}</h2>
        {me && (me.is_approver || me.can_request)
          ? <BrandChangeList canDecide={me.is_approver} />
          : <p className="text-sm text-gray-500">Nothing to show.</p>}
      </div>
    </Page>
  );
}
