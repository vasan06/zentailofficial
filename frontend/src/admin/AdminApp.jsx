import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/dm-sans/latin-800.css";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Icon, useResource, ResourceState } from "./ui";
import Dashboard, { Analytics } from "./Dashboard";
import Bookings from "./Bookings";
import Catalog from "./Catalog";
import "./admin.css";
const navigation = [
  ["/admin", "grid", "Overview"],
  ["/admin/bookings", "calendar", "Appointments"],
  ["/admin/products", "box", "Products"],
  ["/admin/breeds", "paw", "Breed guide"],
  ["/admin/analytics", "chart", "Analytics"],
];
export default function AdminApp() {
  const path = location.pathname;
  const current = path === "/add-product" ? "/admin/products" : path;
  const session = useResource("/api/session-user");
  const [menu, setMenu] = useState(false),
    [logoutError, setLogoutError] = useState(""),
    [leaving, setLeaving] = useState(false);
  useEffect(() => {
    document.title = `${navigation.find((n) => n[0] === current)?.[2] || "Admin"} · ZenTail`;
    document.body.classList.add("zentail-admin-body");
    return () => document.body.classList.remove("zentail-admin-body");
  }, [current]);
  async function logout() {
    setLeaving(true);
    try {
      await api("/api/user/logout", { method: "POST", body: {} });
      location.assign("/");
    } catch (e) {
      setLogoutError(e.message);
      setLeaving(false);
    }
  }
  useEffect(() => {
    if (!menu) return;
    const close = (e) => {
      if (e.key === "Escape") setMenu(false);
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [menu]);
  const user = session.data?.user || session.data;
  return (
    <div className="za-app">
      <a className="za-skip" href="#za-main">
        Skip to content
      </a>
      <aside
        id="za-navigation"
        className={`za-sidebar ${menu ? "za-sidebar-open" : ""}`}
      >
        <a href="/admin" className="za-brand">
          <span className="za-brand-mark">
            <Icon name="paw" size={27} />
          </span>
          <span>
            ZenTail<small>CARE WORKSPACE</small>
          </span>
        </a>
        <div className="za-workspace-label">
          <span className="za-status-dot" />
          Clinic administration
        </div>
        <nav aria-label="Administration">
          {navigation.map(([href, icon, label]) => (
            <a
              key={href}
              href={href}
              className={current === href ? "za-active" : ""}
              aria-current={current === href ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <Icon name={icon} />
              {label}
              {current === href && <span className="za-active-dot" />}
            </a>
          ))}
        </nav>
        <div className="za-sidebar-bottom">
          <div className="za-sidebar-note">
            <Icon name="paw" size={24} />
            <p>
              For the people
              <br />
              who care for pets.
            </p>
          </div>
          <a href="/home">
            <Icon name="arrow" />
            View public site
          </a>
          <button onClick={logout} disabled={leaving}>
            <Icon name="logout" />
            {leaving ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
      <div className="za-workspace">
        <header className="za-topbar">
          <button
            className="za-mobile-menu za-icon-btn"
            aria-label={menu ? "Close navigation" : "Open navigation"}
            aria-expanded={menu}
            aria-controls="za-navigation"
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? "close" : "grid"} />
          </button>
          <span className="za-breadcrumb">
            Workspace <span>/</span>{" "}
            <strong>
              {navigation.find((n) => n[0] === current)?.[2] || "Admin"}
            </strong>
          </span>
          <div className="za-account">
            <span className="za-account-avatar">
              {(user?.name || "A")[0].toUpperCase()}
            </span>
            <div>
              <strong>{user?.name || "Administrator"}</strong>
              <small>Clinic team</small>
            </div>
          </div>
        </header>
        <main id="za-main" className="za-main">
          <p role="alert" className="za-error-text">
            {logoutError}
          </p>
          <ResourceState resource={session}>
            {user?.role === "admin" ? (
              current === "/admin" ? (
                <Dashboard />
              ) : current === "/admin/bookings" ? (
                <Bookings />
              ) : current === "/admin/products" ? (
                <Catalog key="products" kind="products" />
              ) : current === "/admin/breeds" ? (
                <Catalog key="breeds" kind="breeds" />
              ) : current === "/admin/analytics" ? (
                <Analytics />
              ) : (
                <div className="za-state">
                  <h1>Page not found</h1>
                  <a href="/admin">Back to overview</a>
                </div>
              )
            ) : (
              <div className="za-state">
                <h1>Administrator access required</h1>
                <p>
                  Sign in with an administrator account to use this workspace.
                </p>
                <a className="za-btn" href="/">
                  Go to sign in
                </a>
              </div>
            )}
          </ResourceState>
          <footer className="za-footer">
            <span>ZenTail · Care, thoughtfully connected.</span>
            <a href="/privacy">Privacy</a>
          </footer>
        </main>
      </div>
    </div>
  );
}
