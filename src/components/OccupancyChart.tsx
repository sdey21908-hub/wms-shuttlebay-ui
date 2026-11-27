import type { HistoryPoint } from "../types";

const W = 640;
const H = 300;
const M = { top: 24, right: 12, bottom: 44, left: 36 };

export function fmtDay(date: string, long = false): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: long ? "short" : undefined,
    timeZone: "UTC",
  });
}

/** Stacked bars: occupied (solid) + free (hatched) = capacity, one bar per UTC day. */
export function OccupancyChart({ history, capacity }: { history: HistoryPoint[]; capacity: number }) {
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const slot = iw / history.length;
  const bar = Math.min(56, slot * 0.64);
  const y = (v: number) => M.top + ih - (v / capacity) * ih;
  const ticks = [0, capacity / 4, capacity / 2, (capacity * 3) / 4, capacity];

  return (
    <>
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Occupied and free storage locations per day over the last ${history.length} days. A data table follows.`}
        data-testid="occupancy-chart"
      >
        <defs>
          <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="#dcf1e3" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#1e7a46" strokeWidth="2" />
          </pattern>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="#d9d3c4" strokeWidth="1" />
            <text x={M.left - 6} y={y(t) + 4} textAnchor="end" fontSize="11">
              {t}
            </text>
          </g>
        ))}
        {history.map((d, i) => {
          const cx = M.left + slot * i + slot / 2;
          const x = cx - bar / 2;
          const label = fmtDay(d.date);
          const isToday = d.source === "live";
          return (
            <g key={d.date}>
              {d.occupied === null || d.free === null ? (
                <text x={cx} y={y(capacity / 2)} textAnchor="middle" fontSize="12">
                  no data
                </text>
              ) : (
                <>
                  <rect x={x} y={y(d.occupied + d.free)} width={bar} height={(d.free / capacity) * ih} fill="url(#hatch)" stroke="#1e7a46" />
                  <rect x={x} y={y(d.occupied)} width={bar} height={(d.occupied / capacity) * ih} fill="#b3342a" stroke="#7d2019" />
                  {d.occupied > 0 && (
                    <text x={cx} y={y(d.occupied) + Math.min(16, (d.occupied / capacity) * ih - 3)} textAnchor="middle" fontSize="12" fontWeight="700" style={{ fill: "#fff" }}>
                      {d.occupied}
                    </text>
                  )}
                  <text x={cx} y={y(d.occupied + d.free) - 5} textAnchor="middle" fontSize="11">
                    {d.free} free
                  </text>
                </>
              )}
              <text x={cx} y={H - 22} textAnchor="middle" fontSize="11" fontWeight={isToday ? 700 : 400}>
                {label}
              </text>
              {isToday && (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="10">
                  today (live)
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <ul className="legend" aria-label="Chart legend">
        <li><span className="swatch cell-occupied" aria-hidden="true" /> Occupied</li>
        <li><span className="swatch cell-free" aria-hidden="true" /> Free</li>
      </ul>
      <details>
        <summary>View as table</summary>
        <div className="table-wrap">
          <table data-testid="history-table">
            <thead>
              <tr><th>Day (UTC)</th><th>Occupied</th><th>Free</th><th>Source</th></tr>
            </thead>
            <tbody>
              {history.map((d) => (
                <tr key={d.date}>
                  <td>{fmtDay(d.date, true)}</td>
                  <td>{d.occupied ?? "—"}</td>
                  <td>{d.free ?? "—"}</td>
                  <td>{d.source === "live" ? "live (today so far)" : d.source === "snapshot" ? "end-of-day snapshot" : "missing"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
