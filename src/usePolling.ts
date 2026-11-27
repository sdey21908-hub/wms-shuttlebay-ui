import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api";

export const POLL_MS = 3000; // brief requires changes from other sessions within 5 s

/**
 * Fetches immediately, then every `intervalMs` while the tab is visible (and again right
 * when it becomes visible). Responses are applied in request order, so a slow, older poll
 * can never overwrite the result of a newer refresh() issued after a user action.
 */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs = POLL_MS) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const issued = useRef(0);
  const applied = useRef(0);

  const refresh = useCallback(async () => {
    const seq = ++issued.current;
    try {
      const result = await fetcherRef.current();
      if (seq < applied.current) return;
      applied.current = seq;
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (e) {
      if (seq < applied.current) return;
      setError(e instanceof ApiError ? e : new ApiError("Unexpected error", 0, "error"));
    }
  }, []);

  useEffect(() => {
    let timer: number | undefined;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onVisible = () => tick();
    void refresh();
    timer = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, intervalMs]);

  return { data, error, lastUpdated, refresh, setData };
}
