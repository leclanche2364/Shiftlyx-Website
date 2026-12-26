import { NextRequest, NextResponse } from "next/server";
import { growthDestination } from "@/lib/growth-link";
import { capture } from "@/lib/posthog-server";
import { POST as trackDownload } from "@/app/api/track-download/route";

export async function GET(request: NextRequest, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const target = growthDestination(code, request.headers.get("user-agent") || "");
  if (!target) return new Response('<!doctype html><html lang="en"><title>Invalid link</title><p>This link is invalid. Please use the <a href="/download">download page</a> to get the app.</p></html>',
    { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (target.store !== "web") {
    try {
      await trackDownload(new NextRequest(request.url, { method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": request.headers.get("x-forwarded-for") || "" },
        body: JSON.stringify({ platform: target.store, page: "/go", utm_source: target.channel,
          utm_medium: ["tiktok", "instagram", "youtube", "facebook", "linkedin"].includes(target.channel) ? "social" : target.channel,
          utm_campaign: code, utm_content: target.kind, first_source: target.channel, first_page: "/go" }) }));
    } catch {}
  }
  try { await capture("growth_link_click", code, { code, product: "shiftlyx", channel: target.channel, kind: target.kind, store: target.store }); }
  catch {} // Keep the store link usable during an analytics outage.
  return NextResponse.redirect(new URL(target.url, request.url), { status: 302, headers: { "Cache-Control": "no-store" } });
}
