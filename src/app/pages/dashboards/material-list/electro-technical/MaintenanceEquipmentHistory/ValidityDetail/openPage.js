// Ctrl / Cmd + click on a page button opens that page in a new tab; a normal click stays in this tab.
export function openPage(event, navigate, url) {
  if (event?.ctrlKey || event?.metaKey) {
    window.open(url, "_blank");
  } else {
    navigate(url);
  }
}
