export async function capture(event: string, distinctId: string, properties: Record<string, string | boolean>) {
  const key = process.env.POSTHOG_KEY;
  if (!key) throw new Error("PostHog is not configured");
  const host = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
  const response = await fetch(`${host}/capture/`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: key, event, distinct_id: distinctId, properties: { ...properties, $geoip_disable: true } }),
    signal: AbortSignal.timeout(1500) });
  if (!response.ok) throw new Error(`PostHog returned ${response.status}`);
}
