import { capture } from "@/lib/posthog-server";

const label = (value: unknown, max = 100) => typeof value === "string" && /^[a-z0-9_/:.-]+$/i.test(value) ? value.slice(0, max) : "";
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const visitorId = label(body.visitor_id, 36);
    if (!/^[a-f0-9-]{36}$/.test(visitorId)) return Response.json({ error: "Please reload this page and try again." }, { status: 400 });
    const page = label(body.page, 200);
    const firstPage = label(body.first_page, 200);
    await capture("website_pageview", visitorId, { page, first_page: firstPage,
      first_source: label(body.first_source), last_source: label(body.last_source),
      source: label(body.source), medium: label(body.medium), campaign: label(body.campaign, 200) });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Tracking is unavailable. Please continue using the site." }, { status: 503 });
  }
}
