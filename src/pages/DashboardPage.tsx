import { api } from "../api";
import { ConnectionBanner, fmtDateTime } from "../components/Banner";
import { OccupancyChart } from "../components/OccupancyChart";
import { usePolling } from "../usePolling";

export default function DashboardPage() {
  const { data, error, lastUpdated, refresh } = usePolling(api.dashboard, 5000);
  const s = data?.summary;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Auditor dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>
            {lastUpdated ? `Live · updated ${lastUpdated.toLocaleTimeString()}` : "Loading…"}
          </p>
        </div>
      </div>
      <ConnectionBanner error={error} hasData={!!data} lastUpdated={lastUpdated} onRetry={() => void refresh()} />

      {data && s && (
        <div className="stack">
          <section className="kpis" aria-label="Current statistics" data-testid="kpis">
            <div className="kpi"><div className="kpi-value" data-testid="kpi-occupied">{s.occupied}</div><div className="kpi-label">Occupied of {s.capacity}</div></div>
            <div className="kpi"><div className="kpi-value" data-testid="kpi-free">{s.free}</div><div className="kpi-label">Free locations</div></div>
            <div className="kpi"><div className="kpi-value">{s.occupancy_percent}%</div><div className="kpi-label">Occupancy</div></div>
            <div className="kpi"><div className="kpi-value">{s.total_units.toLocaleString()}</div><div className="kpi-label">Units in stock</div></div>
            <div className="kpi"><div className="kpi-value">{s.loaded_today} / {s.unloaded_today}</div><div className="kpi-label">Loaded / unloaded today</div></div>
          </section>

          <section className="card" aria-labelledby="hist-h">
            <h2 id="hist-h">Occupancy, last 7 days</h2>
            <p className="muted">
              Each past day is its end-of-day (23:59 UTC) occupancy; the last bar is today's live value so far.
            </p>
            <OccupancyChart history={data.history} capacity={s.capacity} />
          </section>

          <div className="two-col">
            <section className="card" aria-labelledby="act-h">
              <h2 id="act-h">Recent activity</h2>
              {data.recent_activity.length === 0 ? (
                <p className="muted">No loads or unloads in the last 7 days.</p>
              ) : (
                <ul className="activity" data-testid="activity">
                  {data.recent_activity.map((e) => (
                    <li key={`${e.type}-${e.pallet.id}-${e.at}`}>
                      <span className={`badge ${e.type === "load" ? "badge-free" : "badge-occupied"}`}>{e.type}</span>
                      <span className="mono">{e.pallet.pallet_number}</span>
                      <span>{e.type === "load" ? "→" : "←"} {e.pallet.location}</span>
                      <span className="muted">{e.by ?? "unknown"} · {fmtDateTime(e.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card" aria-labelledby="sh-h">
              <h2 id="sh-h">Shuttle</h2>
              {data.shuttle ? (
                <dl className="details">
                  <dt>Identifier</dt><dd className="mono">{data.shuttle.identifier}</dd>
                  <dt>Status</dt><dd>{data.shuttle.status}</dd>
                  <dt>Battery</dt><dd>{data.shuttle.battery_percent}%</dd>
                </dl>
              ) : (
                <p className="muted">No shuttle configured.</p>
              )}
            </section>
          </div>

          <section className="card" aria-labelledby="pal-h">
            <h2 id="pal-h">Pallets in stock ({data.pallets.length})</h2>
            <div className="table-wrap">
              <table data-testid="pallet-table">
                <thead>
                  <tr><th>Location</th><th>Pallet</th><th>Barcode</th><th>Product</th><th>Qty</th><th>Loaded</th><th>By</th></tr>
                </thead>
                <tbody>
                  {data.pallets.map((p) => (
                    <tr key={p.id}>
                      <td className="mono"><strong>{p.location}</strong></td>
                      <td className="mono">{p.pallet_number}</td>
                      <td className="mono">{p.barcode}</td>
                      <td className="wrap">{p.product_name}</td>
                      <td>{p.quantity.toLocaleString()}</td>
                      <td>{fmtDateTime(p.loaded_at)}</td>
                      <td>{p.loaded_by ?? "—"}</td>
                    </tr>
                  ))}
                  {data.pallets.length === 0 && (
                    <tr><td colSpan={7} className="muted">The warehouse is empty.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
