import { useEffect, useState } from "react";
import { API_BASE } from "../../api/client";
import { Spinner } from "../ui/Spinner";

// The API runs on a free host that sleeps when idle; the first request after a
// nap can take up to a minute. Ping /health on load and, if it doesn't answer
// quickly, tell the user what's happening instead of leaving them guessing.
const SLOW_AFTER_MS = 1000;
const RETRY_EVERY_MS = 3000;
const GIVE_UP_AFTER_MS = 90_000;
const READY_VISIBLE_MS = 2500;

type Status = "checking" | "waking" | "ready" | "failed" | "hidden";

export function ServerWakeToast() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let cancelled = false;
    let wasSlow = false;
    const started = Date.now();

    const slowTimer = setTimeout(() => {
      wasSlow = true;
      if (!cancelled) setStatus("waking");
    }, SLOW_AFTER_MS);

    async function ping() {
      while (!cancelled) {
        try {
          const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
          if (res.ok) return true;
        } catch {
          // Network error while the host boots: retry below.
        }
        if (Date.now() - started > GIVE_UP_AFTER_MS) return false;
        await new Promise(r => setTimeout(r, RETRY_EVERY_MS));
      }
      return false;
    }

    ping().then(ok => {
      if (cancelled) return;
      clearTimeout(slowTimer);
      if (!ok) setStatus("failed");
      else setStatus(wasSlow ? "ready" : "hidden");
    });

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    const t = setTimeout(() => setStatus("hidden"), READY_VISIBLE_MS);
    return () => clearTimeout(t);
  }, [status]);

  if (status === "checking" || status === "hidden") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border border-border shadow-xl max-w-[calc(100vw-2rem)] w-max"
      style={{ background: "var(--color-surface-raised)" }}
    >
      {status === "waking" && (
        <>
          <Spinner size="sm" />
          <div className="font-mono text-xs">
            <p className="text-text font-bold">Waking up the server…</p>
            <p className="text-muted">It naps when idle on free hosting. This can take up to a minute.</p>
          </div>
        </>
      )}
      {status === "ready" && (
        <p className="font-mono text-xs font-bold" style={{ color: "var(--color-success)" }}>
          Server's awake. You're good to go.
        </p>
      )}
      {status === "failed" && (
        <>
          <p className="font-mono text-xs">
            <span className="font-bold" style={{ color: "var(--color-danger)" }}>Couldn't reach the server.</span>
            <span className="text-muted"> Try refreshing in a moment.</span>
          </p>
          <button
            onClick={() => setStatus("hidden")}
            className="ml-1 text-muted hover:text-text text-lg leading-none"
            aria-label="Dismiss"
          >
            ×
          </button>
        </>
      )}
    </div>
  );
}
