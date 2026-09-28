import { NextRequest, NextResponse } from "next/server";

// GET /api/partner-preview?token=ABC234
//
// Server-side seam for the `preview-partner-invite` edge function, the same
// pattern as /api/crew-preview. The page calls this from the browser, not
// during server render, on purpose: link-preview crawlers (WhatsApp,
// iMessage) render the HTML but do not run scripts, so the inviter's rota
// never ends up in a crawler's copy of the page, and each crawl does not
// cost a function call.
//
// What comes back is exactly what the edge function decided to share: first
// name and fourteen days of work / night / off. See that function's header.

const SUPABASE_URL = process.env.SUPABASE_URL || "https://otzyqghfozevhhrcewnm.supabase.co";
const PARTNER_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export async function GET(request: NextRequest) {
  const token = (
    request.nextUrl.searchParams.get("token") ||
    request.nextUrl.searchParams.get("invite_token") ||
    ""
  )
    .trim()
    .toUpperCase();

  if (!PARTNER_CODE.test(token)) {
    return NextResponse.json(
      { error: "That invite link looks incomplete. Ask your partner to send it again." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/preview-partner-invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.SUPABASE_ANON_KEY || "",
        Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY || ""}`,
      },
      body: JSON.stringify({ token }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      // The function's messages are written for people. Pass them through;
      // anything unexpected gets a generic one.
      const message =
        typeof data?.error === "string"
          ? data.error
          : "We could not load this invite just now. Try again in a minute.";
      if (response.status >= 500) {
        console.error("partner-preview edge error:", response.status, data);
      }
      return NextResponse.json(
        { error: message },
        { status: response.status, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        invite_id: data?.invite_id ?? null,
        first_name: data?.first_name ?? "Your partner",
        has_rota: data?.has_rota === true,
        days: Array.isArray(data?.days) ? data.days : [],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("partner-preview API error:", error);
    return NextResponse.json(
      { error: "We could not load this invite just now. Try again in a minute." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
