const CHANNEL = "(?:linkedin|instagram|tiktok|youtube|facebook|email|ad|qr|poster|invite|event|game)";
const KIND = "(?:video|carousel|post|tile)";
const CODE = new RegExp(`^sx-[a-z0-9]{7,10}-${CHANNEL}-${KIND}$`);
export function growthDestination(code: string, agent: string) {
  if (code.length > 30 || !CODE.test(code)) return null;
  const [, , channel, kind] = code.split("-");
  const medium = ["linkedin", "instagram", "tiktok", "youtube", "facebook"].includes(channel) ? "social" : channel;
  const utm = new URLSearchParams({ utm_source: channel, utm_medium: medium, utm_campaign: code, utm_content: kind });
  if (/iPhone|iPad|iPod/.test(agent)) {
    const apple = new URL("https://apps.apple.com/gb/app/shiftlyx-own-your-shift/id6767157095");
    apple.search = new URLSearchParams({ pt: "128656301", ct: code, mt: "8" }).toString();
    return { url: apple.href, store: "iOS", channel, kind };
  }
  if (/Android/i.test(agent)) {
    const play = new URL("https://play.google.com/store/apps/details?id=com.beemal.shiftlyxAI");
    play.searchParams.set("referrer", utm.toString());
    return { url: play.href, store: "Android", channel, kind };
  }
  return { url: "/download?" + utm.toString(), store: "web", channel, kind };
}
