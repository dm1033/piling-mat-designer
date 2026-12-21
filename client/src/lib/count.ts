import type { BrowserEvent } from "@shared/analytics";
import { QUOTE_URL } from "@shared/service";
import type { MouseEvent } from "react";

export function countEvent(event: BrowserEvent) {
  if (
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  )
    return;
  void fetch("/api/count", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

export function countQuote(click: MouseEvent) {
  if (click.button > 1 || !(click.target instanceof Element)) return;
  const href = click.target.closest("a")?.href;
  if (href === QUOTE_URL) countEvent("quote_clicked");
}
