// These pages are shared by every lab (route material-list/:labSlug), so links must keep the lab the user is in.
export const labBase = () => `/dashboards/material-list/${window.location.pathname.match(/\/material-list\/([^/]+)/)?.[1] || "electro-technical"}`;
