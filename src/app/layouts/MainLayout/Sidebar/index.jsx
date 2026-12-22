// Import Dependencies
import { useEffect, useMemo, useState } from "react";
import { useAuthContext } from "app/contexts/auth/context";
import { useLocation } from "react-router";

// Local Imports
import { useBreakpointsContext } from "app/contexts/breakpoint/context";
import { useSidebarContext } from "app/contexts/sidebar/context";
import { navigation } from "app/navigation";
import {
  generateDashboardsConfig,
  getStoredPermissions,
} from "app/navigation/dashboards";
import { useLabsContext } from "app/contexts/labs/context";
import { useDidUpdate } from "hooks";
import { isRouteActive } from "utils/isRouteActive";
import { MainPanel } from "./MainPanel";
import { PrimePanel } from "./PrimePanel";

// ----------------------------------------------------------------------

export function Sidebar() {
  const { pathname } = useLocation();
  const { name, lgAndDown } = useBreakpointsContext();
  const { isExpanded, close } = useSidebarContext();
  const { labs } = useLabsContext();
  // 05-Dec-2026: rebuild the menu when the logged-in user or the dashboard layout changes (MIS link was stale until a refresh).
  const { user: authUser } = useAuthContext();
  const [navTick, setNavTick] = useState(0);
  useEffect(() => {
    const bump = () => setNavTick((t) => t + 1);
    window.addEventListener("dashboard-layout-changed", bump);
    return () => window.removeEventListener("dashboard-layout-changed", bump);
  }, []);

  const dynamicNavigation = useMemo(() => {
    const permissions = getStoredPermissions();
    const dashboardsIndex = navigation.findIndex(
      (item) => item.id === "dashboards",
    );

    if (dashboardsIndex === -1) return navigation;

    const updatedDashboards = generateDashboardsConfig(labs, permissions);
    const newNavigation = [...navigation];
    newNavigation[dashboardsIndex] = updatedDashboards;

    return newNavigation;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labs, authUser, navTick]);

  const initialSegment = useMemo(
    () => dynamicNavigation.find((item) => isRouteActive(item.path, pathname)),
    [dynamicNavigation, pathname],
  );

  const [activeSegmentPath, setActiveSegmentPath] = useState(
    initialSegment?.path,
  );

  const currentSegment = useMemo(() => {
    return dynamicNavigation.find((item) => item.path === activeSegmentPath);
  }, [activeSegmentPath, dynamicNavigation]);

  useDidUpdate(() => {
    const activePath = dynamicNavigation.find((item) =>
      isRouteActive(item.path, pathname),
    )?.path;

    if (!isRouteActive(activeSegmentPath, pathname)) {
      setActiveSegmentPath(activePath);
    }
  }, [activeSegmentPath, dynamicNavigation, pathname]);

  useDidUpdate(() => {
    if (lgAndDown && isExpanded) close();
  }, [name]);

  return (
    <>
      <MainPanel
        nav={dynamicNavigation}
        activeSegment={activeSegmentPath}
        setActiveSegment={setActiveSegmentPath}
      />
      <PrimePanel
        close={close}
        currentSegment={currentSegment}
        pathname={pathname}
      />
    </>
  );
}