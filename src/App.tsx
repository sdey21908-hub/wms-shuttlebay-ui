import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import { Layout } from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import MapPage from "./pages/MapPage";
import ShuttlePage from "./pages/ShuttlePage";

const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="page muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  if (allowed) return <>{children}</>;
  return (
    <div className="card" role="alert" data-testid="forbidden">
      <h1>Access denied</h1>
      <p>Your role does not have access to this page.</p>
      <Link to="/">Back to the map</Link>
    </div>
  );
}

export default function App() {
  const { canAudit, isAdmin } = useAuth();
  return (
    <BrowserRouter>
      <Suspense fallback={<p className="page muted">Loading…</p>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<MapPage />} />
            <Route path="shuttle" element={<ShuttlePage />} />
            <Route path="dashboard" element={<RequireRole allowed={canAudit}><DashboardPage /></RequireRole>} />
            <Route path="users" element={<RequireRole allowed={isAdmin}><UsersPage /></RequireRole>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
