import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { useTheme } from "../useTheme";

const ROLE_LABEL = { admin: "Admin", auditor: "Auditor", technician: "Technician" } as const;

export function Layout() {
  const { user, logout, canAudit, isAdmin } = useAuth();
  const { theme, toggle } = useTheme();
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span>Warehouse Console</span>
        </div>
        <nav aria-label="Main" className="nav">
          <NavLink to="/" end>
            Map
          </NavLink>
          <NavLink to="/shuttle">Shuttle</NavLink>
          {canAudit && <NavLink to="/dashboard">Dashboard</NavLink>}
          {isAdmin && <NavLink to="/users">Users</NavLink>}
        </nav>
        <div className="whoami">
          <span className="who">
            <strong data-testid="current-user">{user?.username}</strong>
            <span className="role-tag">{user ? ROLE_LABEL[user.role] : ""}</span>
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            data-testid="theme-toggle"
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
