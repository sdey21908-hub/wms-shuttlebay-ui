import { useState } from "react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { ConnectionBanner, fmtDateTime } from "../components/Banner";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { usePolling } from "../usePolling";
import type { Cell } from "../types";
import { LoadDialog } from "./LoadDialog";

const STATE_TEXT = { free: "FREE", occupied: "OCCUPIED", transfer: "TRANSFER" } as const;

function PalletDetails({ cell }: { cell: Cell }) {
  const p = cell.pallet!;
  return (
    <dl className="details">
      <dt>Pallet no.</dt>
      <dd className="mono" data-testid="detail-pallet-number">{p.pallet_number}</dd>
      <dt>Barcode</dt>
      <dd className="mono">{p.barcode}</dd>
      <dt>Product</dt>
      <dd>{p.product_name}</dd>
      <dt>Quantity</dt>
      <dd>{p.quantity.toLocaleString()}</dd>
      <dt>Loaded</dt>
      <dd>{fmtDateTime(p.loaded_at)}</dd>
      <dt>Loaded by</dt>
      <dd>{p.loaded_by ?? "—"}</dd>
    </dl>
  );
}

function UnloadDialog({
  cell,
  onClose,
  onDone,
}: {
  cell: Cell;
  onClose: () => void;
  onDone: (close?: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notify = useToast();

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.unload(cell.code);
      notify("success", `Pallet ${res.pallet.pallet_number} unloaded from ${cell.code} and returned to A1.`);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Unexpected error.");
      // The cell may already be empty (someone else unloaded it): refresh the map either way.
      if (e instanceof ApiError && e.status === 409) onDone(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Unload ${cell.code}`} onClose={onClose}>
      <div className="form-grid">
        {error && (
          <div className="banner banner-error" role="alert" style={{ marginBottom: 0 }}>
            {error}
          </div>
        )}
        <p style={{ margin: 0 }}>
          The shuttle will return this pallet to A1 and it will <strong>leave warehouse stock</strong>. This cannot be undone
          from here.
        </p>
        {cell.pallet && <PalletDetails cell={cell} />}
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {error ? "Close" : "Cancel"}
          </button>
          {!error && (
            <button type="button" className="btn btn-danger" onClick={() => void confirm()} disabled={busy}>
              {busy ? "Unloading…" : "Confirm unload"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function MapPage() {
  const { canOperate } = useAuth();
  const notify = useToast();
  const { data, error, lastUpdated, refresh } = usePolling(api.map);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState<{ destination?: string } | null>(null);
  const [unloadOpen, setUnloadOpen] = useState(false);

  const cells = data?.locations ?? [];
  const cell = cells.find((c) => c.code === selected) ?? null;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Warehouse map</h1>
          <p className="muted" style={{ margin: 0 }} aria-live="off">
            {lastUpdated ? `Live · updated ${lastUpdated.toLocaleTimeString()}` : "Loading…"}
          </p>
        </div>
        {canOperate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setLoadOpen({ destination: cell?.status === "free" ? cell.code : undefined })}
            disabled={!data}
          >
            Load pallet
          </button>
        )}
      </div>

      <ConnectionBanner error={error} hasData={!!data} lastUpdated={lastUpdated} onRetry={() => void refresh()} />

      {data && (
        <div className="map-layout">
          <section className="card" aria-label="Warehouse floor">
            <div className="chips" data-testid="summary">
              <span className="chip" data-testid="count-occupied">Occupied: {data.summary.occupied}</span>
              <span className="chip" data-testid="count-free">Free: {data.summary.free}</span>
              <span className="chip">Capacity: {data.summary.capacity}</span>
            </div>
            <div className="grid-frame">
              <span className="grid-corner" aria-hidden="true" />
              <div className="grid-cols" aria-hidden="true">
                {["A", "B", "C", "D", "E"].map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
              <div className="grid-rows" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </div>
            <div className="grid" role="group" aria-label="Locations A1 to E5">
              {cells.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  data-testid={`cell-${c.code}`}
                  data-status={c.status}
                  className={`cell cell-${c.status}${c.code === selected ? " is-selected" : ""}`}
                  aria-pressed={c.code === selected}
                  aria-label={
                    c.status === "transfer"
                      ? `${c.code}, transfer point`
                      : c.status === "occupied"
                        ? `${c.code}, occupied, pallet ${c.pallet?.pallet_number}`
                        : `${c.code}, free`
                  }
                  onClick={() => setSelected(c.code)}
                >
                  <span className="cell-code">{c.code}</span>
                  <span className="cell-state">{STATE_TEXT[c.status]}</span>
                  {c.pallet && <span className="cell-pallet">{c.pallet.pallet_number}</span>}
                  {c.pallet && (
                    <span className="cell-qty" aria-hidden="true" title={`Quantity ${c.pallet.quantity}`}>
                      ×{c.pallet.quantity}
                    </span>
                  )}
                </button>
              ))}
            </div>
            </div>
            <ul className="legend" aria-label="Legend">
              <li><span className="swatch cell-free" aria-hidden="true" /> Free storage</li>
              <li><span className="swatch cell-occupied" aria-hidden="true" /> Occupied storage</li>
              <li><span className="swatch cell-transfer" aria-hidden="true" /> A1 transfer point (no storage)</li>
            </ul>
          </section>

          <aside className={`card details-panel${cell ? " has-selection" : ""}`} aria-label="Location details" aria-live="polite" data-testid="details-panel">
            {!cell && <p className="muted" style={{ margin: 0 }}>Select a location to see its status and pallet details.</p>}
            {cell && (
              <>
                <h2>
                  Location <span className="mono">{cell.code}</span>{" "}
                  <span className={`badge badge-${cell.status}`}>{STATE_TEXT[cell.status]}</span>
                </h2>
                {cell.status === "transfer" && (
                  <p>A1 is the transfer point where pallets enter and leave the warehouse. It never holds stock.</p>
                )}
                {cell.status === "free" && (
                  <>
                    <p>This storage location is empty.</p>
                    {canOperate && (
                      <button type="button" className="btn btn-primary" onClick={() => setLoadOpen({ destination: cell.code })}>
                        Load pallet here
                      </button>
                    )}
                  </>
                )}
                {cell.status === "occupied" && cell.pallet && (
                  <>
                    <PalletDetails cell={cell} />
                    {canOperate && (
                      <button type="button" className="btn btn-danger" onClick={() => setUnloadOpen(true)}>
                        Unload pallet
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {loadOpen && (
        <LoadDialog
          cells={cells}
          initialDestination={loadOpen.destination}
          onClose={() => setLoadOpen(null)}
          onLoaded={(pallet) => {
            setLoadOpen(null);
            setSelected(pallet.location);
            notify("success", `Pallet ${pallet.pallet_number} loaded to ${pallet.location}.`);
            void refresh();
          }}
        />
      )}
      {unloadOpen && cell && (
        <UnloadDialog
          cell={cell}
          onClose={() => setUnloadOpen(false)}
          onDone={(close = true) => {
            if (close) setUnloadOpen(false);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
