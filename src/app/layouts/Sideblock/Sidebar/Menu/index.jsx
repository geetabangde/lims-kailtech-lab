// Import Dependencies
import { useLocation } from "react-router";
import { useRef, useState, useMemo, useEffect } from "react"; // Add useMemo
import { useAuthContext } from "app/contexts/auth/context";
import {
  useDidUpdate,
  useIsomorphicEffect,
} from "hooks";
import SimpleBar from "simplebar-react";

// Local Imports
import { navigation } from "app/navigation";
import {
  generateDashboardsConfig,
  getStoredPermissions,
} from "app/navigation/dashboards";
import { useLabsContext } from "app/contexts/labs/context"; // Add this
import { Group } from "./Group";
import { Accordion } from "components/ui";
import { isRouteActive } from "utils/isRouteActive";

// ----------------------------------------------------------------------

export function Menu() {
  const { pathname } = useLocation();
  const { ref } = useRef();

  // ✅ Fetch labs data from context
  const { labs, loading } = useLabsContext();
  // 05-Dec-2026: rebuild the menu when the logged-in user or the dashboard layout changes (MIS link was stale until a refresh).
  const { user: authUser } = useAuthContext();
  const [navTick, setNavTick] = useState(0);
  useEffect(() => {
    const bump = () => setNavTick((t) => t + 1);
    window.addEventListener("dashboard-layout-changed", bump);
    return () => window.removeEventListener("dashboard-layout-changed", bump);
  }, []);

  // ✅ Generate dynamic navigation config
  const dynamicNavigation = useMemo(() => {
    const permissions = getStoredPermissions();
    // Find the dashboards item in navigation array
    const dashboardsIndex = navigation.findIndex(item => item.id === 'dashboards');

    if (dashboardsIndex === -1) return navigation;

    // Generate dynamic dashboards config with labs data
    const updatedDashboards = generateDashboardsConfig(labs, permissions);

    // Replace the static dashboards with dynamic one
    const newNavigation = [...navigation];
    newNavigation[dashboardsIndex] = updatedDashboards;

    return newNavigation;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labs, authUser, navTick]);

  const activeGroup = dynamicNavigation.find((item) => {
    if (item.path) return isRouteActive(item.path, pathname);
  });

  const activeCollapsible = activeGroup?.childs?.find((item) => {
    if (item.path) return isRouteActive(item.path, pathname);
  });

  const [expanded, setExpanded] = useState(activeCollapsible?.path || null);

  useDidUpdate(() => {
    activeCollapsible?.path !== expanded &&
      setExpanded(activeCollapsible?.path);
  }, [activeCollapsible?.path]);

  useIsomorphicEffect(() => {
    const activeItem = ref?.current?.querySelector("[data-menu-active=true]");
    activeItem?.scrollIntoView({ block: "center" });
  }, []);

  // ✅ Show loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center p-4">
        <div className="text-sm text-gray-500">Loading labs...</div>
      </div>
    );
  }

  return (
    <SimpleBar
      scrollableNodeProps={{ ref }}
      className="h-full overflow-x-hidden pb-6"
    >
      <Accordion value={expanded} onChange={setExpanded} className="space-y-1">
        {dynamicNavigation.map((nav) => (
          <Group key={nav.id} data={nav} />
        ))}
      </Accordion>
    </SimpleBar>
  );
}