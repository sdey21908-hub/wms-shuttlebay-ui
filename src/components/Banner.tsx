import type { ApiError } from "../api";

/** Shown when polling fails. With data on screen it's a stale-data warning, otherwise a hard error. */
export function ConnectionBanner({
  error,
  hasData,
  lastUpdated,
  onRetry,
}: {
  error: ApiError | null;
  hasData: boolean;
  lastUpdated: Date | null;
  onRetry: () => void;
}) {
  if (!error) return null;
  return (
    <div className="banner banner-warn" role="alert">
      <span>
        {hasData
          ? `Connection problem: showing data from ${lastUpdated?.toLocaleTimeString() ?? "earlier"}. Retrying automatically.`
          : error.message}
      </span>
      <button type="button" className="btn btn-small" onClick={onRetry}>
        Retry now
      </button>
    </div>
  );
}

export function fmtDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
