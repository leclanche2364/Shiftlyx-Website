"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { trackInviteOpen } from "@/lib/invite-handoff";

type DayKind = "work" | "night" | "off" | "unknown";

interface PreviewDay {
  date: string;
  kind: DayKind;
}

interface PartnerPreview {
  invite_id: string | null;
  first_name: string;
  has_rota: boolean;
  days: PreviewDay[];
}

const STYLE: Record<DayKind, { cell: string; label: string }> = {
  work: { cell: "bg-amber-100 text-amber-800 border-amber-200", label: "Day" },
  night: { cell: "bg-indigo-100 text-indigo-800 border-indigo-200", label: "Night" },
  off: { cell: "bg-emerald-100 text-emerald-800 border-emerald-200", label: "Off" },
  unknown: { cell: "bg-slate-50 text-slate-400 border-slate-200", label: "" },
};

function weekday(date: string): string {
  // Parse as a calendar date, not an instant, so no timezone shifts the day.
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  });
}

function dayOfMonth(date: string): string {
  return String(Number(date.slice(8, 10)));
}

/**
 * The reason to tap a partner invite: their next two weeks, before you have
 * the app. Fetched in the browser (see /api/partner-preview for why), and
 * reports the open once it knows which invite this is.
 */
export default function PartnerRotaPreview({
  token,
  onName,
}: {
  token: string;
  onName?: (name: string) => void;
}) {
  const [data, setData] = useState<PartnerPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/partner-preview?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !body || body.error) {
          setError(
            body?.error ||
              "We could not load this invite just now. Try again in a minute."
          );
          trackInviteOpen("partner", null);
          return;
        }
        setData(body as PartnerPreview);
        onName?.((body as PartnerPreview).first_name);
        trackInviteOpen("partner", (body as PartnerPreview).invite_id);
      })
      .catch(() => {
        if (cancelled) return;
        setError("We could not load this invite just now. Check your connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 text-sm text-[#64748b] py-8">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading their shifts…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white/80 p-5 text-sm text-[#475569]">
        {error}
      </div>
    );
  }

  if (!data) return null;

  if (!data.has_rota) {
    return (
      <div className="rounded-xl border border-[#e2e8f0] bg-white/80 p-5 text-sm text-[#475569]">
        {data.first_name} has not added their rota yet. Get the app, connect,
        and you will see it here as soon as they do.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white/90 p-4 sm:p-6 shadow-sm text-left">
      <p className="text-sm font-semibold text-foreground mb-3">
        {data.first_name}&apos;s next two weeks
      </p>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {data.days.map((day) => (
          <div
            key={day.date}
            className={`rounded-lg border px-1 py-2 text-center ${STYLE[day.kind].cell}`}
          >
            <div className="text-[10px] uppercase tracking-wide opacity-70">
              {weekday(day.date)}
            </div>
            <div className="text-sm font-semibold">{dayOfMonth(day.date)}</div>
            <div className="text-[10px] font-medium h-3">{STYLE[day.kind].label}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-[#94a3b8] mt-3">
        Blank days have nothing planned yet. Add your own rota in the app to
        see where your days off line up.
      </p>
    </div>
  );
}
