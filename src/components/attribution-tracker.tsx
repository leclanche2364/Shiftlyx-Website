"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { readAttribution, rememberAttribution, safePage } from "@/lib/attribution";

export default function AttributionTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (location.hostname === "localhost" || location.hostname.endsWith(".vercel.app") || navigator.webdriver) return;
    try {
      const state = rememberAttribution(localStorage, new URL(location.href), document.referrer, () => crypto.randomUUID());
      fetch("/api/track-visit", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: state.visitorId, page: safePage(location.pathname), first_page: state.firstPage,
          first_source: state.first.source, last_source: state.last.source,
          source: state.last.source, medium: state.last.medium, campaign: state.last.campaign }) }).catch(() => {});
    } catch {}
  }, [pathname]);
  useEffect(() => {
    // Download page already tracks its own buttons. This covers store links elsewhere,
    // including invite pages, without changing their existing handoff handlers.
    if (pathname === "/download") return;
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest("a");
      if (!anchor) return;
      let store: "iOS" | "Android";
      try {
        const host = new URL(anchor.href).hostname;
        if (host === "apps.apple.com") store = "iOS";
        else if (host === "play.google.com") store = "Android";
        else return;
      } catch { return; }
      const saved = readAttribution();
      fetch("/api/track-download", { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: store, page: safePage(location.pathname),
          utm_source: saved?.last.source || "Direct", utm_medium: saved?.last.medium || "direct",
          utm_campaign: saved?.last.campaign || "", first_source: saved?.first.source || "Direct",
          first_page: saved?.firstPage || safePage(location.pathname) }) }).catch(() => {});
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [pathname]);
  return null;
}
