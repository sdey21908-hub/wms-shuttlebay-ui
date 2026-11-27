import { useMemo, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { Modal } from "../components/Modal";
import type { Cell, Pallet, Summary } from "../types";

type Fields = "pallet_number" | "barcode" | "product_name" | "quantity" | "destination";
type Errors = Partial<Record<Fields, string>>;

const FIELDS: Fields[] = ["pallet_number", "barcode", "product_name", "quantity", "destination"];

/** Mirrors the API rules for instant feedback; the API remains the authority. */
function validate(v: Record<Fields, string>): Errors {
  const e: Errors = {};
  const num = v.pallet_number.trim();
  if (!num) e.pallet_number = "Enter the pallet number.";
  else if (num.length > 32) e.pallet_number = "At most 32 characters.";
  else if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(num)) e.pallet_number = "Use letters, digits, '.', '_' or '-' only.";
  const bc = v.barcode.trim();
  if (!bc) e.barcode = "Enter the barcode.";
  else if (!/^[A-Za-z0-9]{4,64}$/.test(bc)) e.barcode = "4-64 letters/digits, no spaces or symbols.";
  if (!v.product_name.trim()) e.product_name = "Enter the item / product name.";
  else if (v.product_name.trim().length > 120) e.product_name = "At most 120 characters.";
  const q = v.quantity.trim();
  if (!q) e.quantity = "Enter the quantity.";
  else if (!/^\d+$/.test(q) || Number(q) < 1) e.quantity = "Whole number of at least 1.";
  else if (Number(q) > 100000) e.quantity = "At most 100,000.";
  if (!v.destination) e.destination = "Choose a free storage location.";
  return e;
}

export function LoadDialog({
  cells,
  initialDestination,
  onClose,
  onLoaded,
}: {
  cells: Cell[];
  initialDestination?: string;
  onClose: () => void;
  onLoaded: (pallet: Pallet, summary: Summary) => void;
}) {
  const freeCodes = useMemo(() => cells.filter((c) => c.status === "free").map((c) => c.code), [cells]);
  const [values, setValues] = useState<Record<Fields, string>>({
    pallet_number: "",
    barcode: "",
    product_name: "",
    quantity: "",
    destination: initialDestination ?? "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // If the chosen cell was taken by someone else while the dialog was open, treat it as unselected.
  const destination = freeCodes.includes(values.destination) ? values.destination : "";
  const lostDestination = values.destination !== "" && destination === "";

  const set = (field: Fields) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const current = { ...values, destination };
    const found = validate(current);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) {
      const first = FIELDS.find((f) => found[f]);
      if (first) document.getElementById(`load-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await api.load({
        pallet_number: current.pallet_number.trim(),
        barcode: current.barcode.trim(),
        product_name: current.product_name.trim(),
        quantity: Number(current.quantity),
        destination: current.destination,
      });
      onLoaded(res.pallet, res.summary);
    } catch (err) {
      if (err instanceof ApiError) {
        const fe: Errors = {};
        for (const f of FIELDS) if (err.fieldErrors[f]?.length) fe[f] = err.fieldErrors[f][0];
        setErrors(fe);
        setFormError(err.message);
      } else {
        setFormError("Unexpected error. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  const field = (f: Fields) => ({
    id: `load-${f}`,
    "aria-invalid": errors[f] ? (true as const) : undefined,
    "aria-describedby": errors[f] ? `load-${f}-err` : undefined,
  });
  const err = (f: Fields) =>
    errors[f] ? (
      <span id={`load-${f}-err`} className="field-error">
        {errors[f]}
      </span>
    ) : null;

  return (
    <Modal title="Load pallet" onClose={onClose}>
      <form className="form-grid" onSubmit={submit} noValidate>
        <p className="muted" style={{ margin: 0 }}>
          The pallet is palletised at A1 and shuttled to the destination.
        </p>
        {formError && (
          <div className="banner banner-error" role="alert" style={{ marginBottom: 0 }}>
            {formError}
          </div>
        )}
        {lostDestination && !formError && (
          <div className="banner banner-warn" role="status" style={{ marginBottom: 0 }}>
            {values.destination} was just taken. Choose another location.
          </div>
        )}
        <div className="form-row">
          <label>
            Pallet number
            <input {...field("pallet_number")} value={values.pallet_number} onChange={set("pallet_number")} autoComplete="off" />
            {err("pallet_number")}
          </label>
          <label>
            Barcode
            <input {...field("barcode")} value={values.barcode} onChange={set("barcode")} autoComplete="off" inputMode="text" />
            {err("barcode")}
          </label>
        </div>
        <label>
          Item / product name
          <input {...field("product_name")} value={values.product_name} onChange={set("product_name")} autoComplete="off" />
          {err("product_name")}
        </label>
        <div className="form-row">
          <label>
            Quantity
            <input {...field("quantity")} value={values.quantity} onChange={set("quantity")} inputMode="numeric" autoComplete="off" />
            {err("quantity")}
          </label>
          <label>
            Destination
            <select {...field("destination")} value={destination} onChange={set("destination")}>
              <option value="">{freeCodes.length ? "Select location…" : "No free locations"}</option>
              {freeCodes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {err("destination")}
          </label>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || freeCodes.length === 0}>
            {busy ? "Loading…" : "Load pallet"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
