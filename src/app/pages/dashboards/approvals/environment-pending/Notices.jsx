import { Link } from "react-router-dom";
import BrandChangeList, { useBrandChangeMe } from "./BrandChangeList";

// Dashboard strip: shown only to an approver with something waiting.
export function BrandPendingBanner() {
  const me = useBrandChangeMe();
  if (!me?.is_approver || !me.pending_count) return null;
  return (
    <div className="px-4 pt-4">
      <Link to="/dashboards/approvals/environment-pending" className="block rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
        Environment pending: {me.pending_count} Brand/Source change(s) waiting for approval
      </Link>
    </div>
  );
}

// Read-only section on the Email Log page for the person who raises the changes.
export function MyBrandChanges() {
  const me = useBrandChangeMe();
  if (!me?.can_request) return null;
  return (
    <div className="space-y-2 pt-4">
      <h3 className="text-base font-bold text-[#18457c]">My Brand/Source changes</h3>
      <BrandChangeList canDecide={false} />
    </div>
  );
}
