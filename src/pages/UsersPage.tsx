import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";
import { fmtDateTime } from "../components/Banner";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import type { Role, User } from "../types";

const ROLES: Role[] = ["admin", "auditor", "technician"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function PasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.setPassword(user.id, pw);
      notify("success", `Password reset for ${user.username}. They must sign in again.`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.password?.[0] ?? err.message) : "Unexpected error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Reset password: ${user.username}`} onClose={onClose}>
      <form className="form-grid" onSubmit={submit} noValidate>
        {error && <div className="banner banner-error" role="alert" style={{ marginBottom: 0 }}>{error}</div>}
        <label>
          New password
          <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <span className="hint">12-128 characters, no spaces.</span>
        </label>
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Set password"}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { user: me } = useAuth();
  const notify = useToast();
  const [users, setUsers] = useState<User[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resetFor, setResetFor] = useState<User | null>(null);
  const [removeFor, setRemoveFor] = useState<User | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [form, setForm] = useState({ username: "", password: "", role: "technician" as Role });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formBusy, setFormBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await api.users());
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load users.");
    }
  }, []);
  useEffect(() => void load(), [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (formBusy) return;
    setFormBusy(true);
    setFormErrors({});
    try {
      const u = await api.createUser({ ...form, username: form.username.trim() });
      notify("success", `User ${u.username} created as ${cap(u.role)}.`);
      setForm({ username: "", password: "", role: "technician" });
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        const fe: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) fe[k] = v[0];
        setFormErrors(Object.keys(fe).length ? fe : { form: err.message });
      } else setFormErrors({ form: "Unexpected error." });
    } finally {
      setFormBusy(false);
    }
  }

  async function change(u: User, patch: { role?: Role; is_active?: boolean }, okText: string) {
    setBusyId(u.id);
    try {
      await api.updateUser(u.id, patch);
      notify("success", okText);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
      await load();
    }
  }

  async function remove(u: User) {
    setBusyId(u.id);
    try {
      await api.removeUser(u.id);
      notify("success", `${u.username} no longer has access.`);
      setRemoveFor(null);
    } catch (err) {
      notify("error", err instanceof Error ? err.message : "Could not remove access.");
      setRemoveFor(null);
    } finally {
      setBusyId(null);
      await load();
    }
  }

  return (
    <div>
      <div className="page-head"><h1>User administration</h1></div>

      <section className="card" aria-labelledby="new-h" style={{ marginBottom: "1rem" }}>
        <h2 id="new-h">Create user</h2>
        <form className="form-grid" onSubmit={create} noValidate style={{ marginTop: "0.75rem" }}>
          {formErrors.form && <div className="banner banner-error" role="alert" style={{ marginBottom: 0 }}>{formErrors.form}</div>}
          <div className="form-row">
            <label>
              Username
              <input value={form.username} autoComplete="off" aria-invalid={!!formErrors.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              {formErrors.username && <span className="field-error">{formErrors.username}</span>}
            </label>
            <label>
              Password
              <input type="password" autoComplete="new-password" value={form.password} aria-invalid={!!formErrors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <span className="hint">12-128 characters, no spaces.</span>
              {formErrors.password && <span className="field-error">{formErrors.password}</span>}
            </label>
          </div>
          <div className="form-row">
            <label>
              Role
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r} value={r}>{cap(r)}</option>)}
              </select>
            </label>
            <div style={{ display: "flex", alignItems: "end" }}>
              <button className="btn btn-primary" type="submit" disabled={formBusy}>{formBusy ? "Creating…" : "Create user"}</button>
            </div>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="all-h">
        <h2 id="all-h">All users</h2>
        {loadError && <div className="banner banner-error" role="alert" style={{ marginTop: "0.75rem" }}>{loadError}</div>}
        <div className="table-wrap">
          <table data-testid="users-table">
            <thead><tr><th>Username</th><th>Role</th><th>Access</th><th>Last login</th><th>Actions</th></tr></thead>
            <tbody>
              {(users ?? []).map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} data-testid={`user-row-${u.username}`}>
                    <td className="mono"><strong>{u.username}</strong>{self && " (you)"}</td>
                    <td>
                      <select
                        aria-label={`Role for ${u.username}`}
                        value={u.role}
                        disabled={busyId === u.id || self}
                        style={{ minHeight: 36, width: "auto" }}
                        onChange={(e) => void change(u, { role: e.target.value as Role }, `${u.username} is now ${cap(e.target.value)}.`)}
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{cap(r)}</option>)}
                      </select>
                    </td>
                    <td><span className={`badge ${u.is_active ? "badge-free" : "badge-occupied"}`}>{u.is_active ? "Active" : "Removed"}</span></td>
                    <td>{fmtDateTime(u.last_login)}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button className="btn btn-small btn-ghost" onClick={() => setResetFor(u)} disabled={busyId === u.id}>Reset password</button>
                        {u.is_active ? (
                          <button className="btn btn-small btn-danger" onClick={() => setRemoveFor(u)} disabled={busyId === u.id || self} title={self ? "You cannot remove your own access" : undefined}>Remove access</button>
                        ) : (
                          <button className="btn btn-small" onClick={() => void change(u, { is_active: true }, `${u.username} access restored.`)} disabled={busyId === u.id}>Restore access</button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {resetFor && <PasswordDialog user={resetFor} onClose={() => setResetFor(null)} />}
      {removeFor && (
        <Modal title={`Remove access: ${removeFor.username}`} onClose={() => setRemoveFor(null)}>
          <div className="form-grid">
            <p style={{ margin: 0 }}>
              <strong>{removeFor.username}</strong> will be signed out and unable to log in. The account is kept and access can be restored later.
            </p>
            <div className="actions">
              <button className="btn btn-ghost" onClick={() => setRemoveFor(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => void remove(removeFor)} disabled={busyId === removeFor.id}>Remove access</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
