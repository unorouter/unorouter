import { themeFontHref } from "@/lib/theme/fonts";

const THEME_ATTR = "data-theme-font";
const PREVIEW_ATTR = "data-font-preview";

function appendLink(href: string, attr: string) {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.setAttribute(attr, "");
  document.head.appendChild(link);
}

// The layout renders the same links from the cookie, so a matching set is left alone.
export function syncThemeFontLinks(hrefs: string[]) {
  const existing = [
    ...document.head.querySelectorAll<HTMLLinkElement>(`link[${THEME_ATTR}]`),
  ];
  for (const link of existing) {
    if (!hrefs.includes(link.getAttribute("href") ?? "")) link.remove();
  }
  const kept = existing
    .filter((link) => link.isConnected)
    .map((link) => link.getAttribute("href"));
  for (const href of hrefs) {
    if (!kept.includes(href)) appendLink(href, THEME_ATTR);
  }
}

export function loadPreviewFont(id: string) {
  const href = themeFontHref(id);
  if (document.head.querySelector(`link[href="${href}"]`)) return;
  appendLink(href, PREVIEW_ATTR);
}
