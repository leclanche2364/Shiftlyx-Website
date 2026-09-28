import { NextRequest, NextResponse } from "next/server";

// POST /api/invite-open
//
// Forwards `invite_link_opened` to PostHog from the server, so the site
// needs no client-side PostHog setup and the project key never has to be
// in the browser bundle.
//
// Set in Vercel: POSTHOG_KEY and POSTHOG_HOST, both the SAME values as the
// app's .env, or the website's opens land in a different project from the
// app's shares and joins. POSTHOG_HOST defaults to the US cloud, matching
// the app's own default in posthog_provider.dart. Without a key this answers
// 204 and does nothing, which is the right failure for a counter.
//
// Input is validated to a fixed shape. Nothing the caller sends becomes an
// event name or a person, so this cannot be used to write arbitrary events
// into the project.

const POSTHOG_HOST = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const key = (process.env.POSTHOG_KEY || "").trim();
  if (!key) return new NextResponse(null, { status: 204 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const inviteType = body.invite_type === "partner" || body.invite_type === "crew"
    ? body.invite_type
    : null;
  const visitorId = typeof body.visitor_id === "string" ? body.visitor_id.slice(0, 64) : "";
  if (!inviteType || !visitorId) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const inviteId =
    typeof body.invite_id === "string" && UUID.test(body.invite_id) ? body.invite_id : null;
  const platform = ["ios", "android", "desktop"].includes(String(body.platform))
    ? String(body.platform)
    : "unknown";

  try {
    const res = await fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event: "invite_link_opened",
        distinct_id: `web-invite-${visitorId}`,
        properties: {
          invite_type: inviteType,
          invite_id: inviteId,
          platform,
          source: "website",
          // Anonymous web visitor: do not create a PostHog person for them.
          $process_person_profile: false,
        },
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.error("invite-open: PostHog answered", res.status);
    }
  } catch (error) {
    console.error("invite-open: PostHog unreachable", error);
  }
  return new NextResponse(null, { status: 204 });
}
