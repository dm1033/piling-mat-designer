import { pageHead } from "@shared/pages";

export function changePageHead(pathname: string) {
  document.head.querySelectorAll("[data-page]").forEach(el => el.remove());
  for (const { tag, text, attrs } of pageHead(pathname)) {
    const el = document.createElement(tag);
    el.dataset.page = "";
    for (const [name, content] of Object.entries(attrs || {}))
      el.setAttribute(name, content);
    if (text) el.textContent = text;
    document.head.appendChild(el);
  }
}
