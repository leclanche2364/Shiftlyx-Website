// Shared helpers for the two invite landing pages (/join/[token] and
// /partner-invite/[token]).
//
// Three jobs, all about the person who does NOT have the app yet:
//
// 1. Carry the invite across the install. On Android, Google Play keeps a
//    `referrer` string from the store URL and hands it to the app after
//    install (the app reads it in InstallReferrerService). On iOS nothing
//    survives an App Store install for free, so we copy the invite link to
//    the clipboard when they tap, and the app's "Got an invite?" field takes
//    it back.
// 2. Count the open. `invite_link_opened` is the one funnel step only the
//    website can see.
// 3. Keep it in one place so the two pages cannot drift apart again.

export type InviteType = "partner" | "crew";

const APP_STORE_URL =
  "https://apps.apple.com/id/app/shiftlyx-own-your-shift/id6767157095";
const PLAY_STORE_ID = "com.beemal.shiftlyxAI";

export function inviteLinkFor(type: InviteType, token: string): string {
  return type === "partner"
    ? `https://www.shiftlyx.com/partner-invite/${token}`
    : `https://www.shiftlyx.com/join/${token}`;
}

/** Play Store URL carrying the invite in the install referrer. */
export function playStoreUrlFor(type: InviteType, token: string | null): string {
  const base = `https://play.google.com/store/apps/details?id=${PLAY_STORE_ID}`;
  if (!token) return base;
  // Must match InviteLinkParser._fromReferrer in the app.
  const referrer = `invite_type=${type}&invite_token=${token}`;
  return `${base}&referrer=${encodeURIComponent(referrer)}`;
}

export function appStoreUrl(): string {
  return APP_STORE_URL;
}

/**
 * Copy the invite so the app can take it back after an App Store install.
 * Must be called from inside a tap handler: browsers refuse clipboard writes
 * that no person asked for. Resolves to whether it worked, never throws.
 */
export async function copyInviteForInstall(
  type: InviteType,
  token: string | null
): Promise<boolean> {
  if (!token || typeof navigator === "undefined") return false;
  const link = inviteLinkFor(type, token);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
      return true;
    }
  } catch {
    // Fall through to the old way.
  }
  try {
    const area = document.createElement("textarea");
    area.value = link;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** A per-tab anonymous id, so repeat opens in one visit count once. */
function visitorId(): string {
  const key = "shiftlyx_invite_visitor";
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(key, id);
    return id;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/**
 * Report `invite_link_opened`. Sends the invite's database id, NEVER the
 * token: the token is what lets someone join or read a rota, so it does not
 * belong in an analytics tool. Fire and forget by design (sendBeacon), and
 * silent on failure: a missed count must never break the page.
 */
export function trackInviteOpen(type: InviteType, inviteId: string | null) {
  if (typeof window === "undefined") return;
  const onceKey = `shiftlyx_invite_open_${type}_${inviteId ?? "unknown"}`;
  try {
    if (sessionStorage.getItem(onceKey)) return;
    sessionStorage.setItem(onceKey, "1");
  } catch {
    // Private mode: count it anyway.
  }
  const ua = navigator.userAgent || "";
  const body = JSON.stringify({
    invite_type: type,
    invite_id: inviteId,
    visitor_id: visitorId(),
    platform: /iPad|iPhone|iPod/.test(ua)
      ? "ios"
      : /Android/i.test(ua)
        ? "android"
        : "desktop",
  });
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/invite-open", blob)) return;
  } catch {
    // fall back to fetch
  }
  fetch("/api/invite-open", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
