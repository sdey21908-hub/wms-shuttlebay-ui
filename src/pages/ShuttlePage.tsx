import { api } from "../api";
import { ConnectionBanner, fmtDateTime } from "../components/Banner";
import { usePolling } from "../usePolling";

const STATUS_ICON = { idle: "●", moving: "➜", charging: "⚡", fault: "⚠" } as const;

export default function ShuttlePage() {
  const { data, error, lastUpdated, refresh } = usePolling(api.shuttle, 5000);
  const low = !!data && data.battery_percent < 20;

  return (
    <div>
      <div className="page-head">
        <h1>Shuttle status</h1>
      </div>
      <ConnectionBanner error={error} hasData={!!data} lastUpdated={lastUpdated} onRetry={() => void refresh()} />
      {data && (
        <section className="card stack" style={{ maxWidth: 520 }} aria-label="Shuttle">
          <dl className="details" style={{ margin: 0 }}>
            <dt>Identifier</dt>
            <dd className="mono" data-testid="shuttle-id">{data.identifier}</dd>
            <dt>Status</dt>
            <dd data-testid="shuttle-status">
              <span aria-hidden="true">{STATUS_ICON[data.status]} </span>
              {data.status.charAt(0).toUpperCase() + data.status.slice(1)}
            </dd>
            <dt>Battery</dt>
            <dd data-testid="shuttle-battery">
              {data.battery_percent}%{low && " (low)"}
            </dd>
            <dt>Last updated</dt>
            <dd>{fmtDateTime(data.updated_at)}</dd>
          </dl>
          <div
            className={`meter${low ? " low" : ""}`}
            role="progressbar"
            aria-label="Battery level"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={data.battery_percent}
          >
            <span style={{ width: `${data.battery_percent}%` }} />
          </div>
        </section>
      )}
    </div>
  );
}
