export type Touch = { source: string; medium: string; campaign: string };
export type Attribution = { first: Touch; last: Touch; firstPage: string; visitorId: string };
const KEY = "shiftlyx_attribution_v1";
const clean = (value: string | null, limit: number) => value && /^[a-z0-9_-]+$/i.test(value) ? value.slice(0, limit) : "";
const safePage = (path: string) => path.replace(/^\/(join|partner-invite)\/[^/]+/, "/$1/:token").slice(0, 200);
const matches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function sourceFrom(url: URL, referrer: string): Touch | null {
  const tagged = clean(url.searchParams.get("utm_source"), 100);
  if (tagged) return { source: tagged, medium: clean(url.searchParams.get("utm_medium"), 50) || "campaign", campaign: clean(url.searchParams.get("utm_campaign"), 200) };
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return null; }
  if (matches(host, url.hostname.toLowerCase()) || matches(host, "shiftlyx.com") || matches(host, "vercel.app")) return null;
  const engines: [string, string][] = [["google.com", "Google"], ["google.co.uk", "Google"], ["bing.com", "Bing"], ["yahoo.com", "Yahoo"], ["yahoo.co.uk", "Yahoo"], ["ecosia.org", "Ecosia"], ["duckduckgo.com", "DuckDuckGo"], ["search.brave.com", "Brave"]];
  const email = ["mail.google.com", "mail.yahoo.com", "outlook.live.com", "outlook.office.com", "mail.proton.me", "mail.aol.com"].some(domain => matches(host, domain));
  if (email) return { source: "Email", medium: "email", campaign: "" };
  const engine = engines.find(([domain]) => matches(host, domain));
  if (engine) return { source: engine[1], medium: "organic", campaign: "" };
  const social: [string, string][] = [["tiktok.com", "TikTok"], ["instagram.com", "Instagram"], ["facebook.com", "Facebook"], ["fb.com", "Facebook"], ["youtube.com", "YouTube"], ["youtu.be", "YouTube"], ["x.com", "Twitter/X"], ["twitter.com", "Twitter/X"], ["linkedin.com", "LinkedIn"], ["reddit.com", "Reddit"]];
  const network = social.find(([domain]) => matches(host, domain));
  return { source: network?.[1] || "Referral", medium: network ? "social" : "referral", campaign: "" };
}

export function rememberAttribution(storage: Pick<Storage, "getItem" | "setItem">, url: URL, referrer: string, visitorId: () => string): Attribution {
  const direct = { source: "Direct", medium: "direct", campaign: "" };
  let saved: Partial<Attribution> = {};
  try { saved = JSON.parse(storage.getItem(KEY) || "{}") || {}; } catch {}
  const current = sourceFrom(url, referrer);
  const state: Attribution = { first: saved.first?.source && saved.first.source !== "Direct" ? saved.first : current || saved.first || direct,
    last: current || saved.last || direct, firstPage: saved.firstPage || safePage(url.pathname),
    visitorId: saved.visitorId || visitorId() };
  storage.setItem(KEY, JSON.stringify(state));
  return state;
}

export function readAttribution(): Attribution | null {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}
export { safePage };
