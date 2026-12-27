import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fredoka";
import { useEffect, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelsTopLeft,
  PawPrint,
  ShoppingBag,
  UsersRound,
} from "lucide-react";
import { api } from "../lib/api";
import { Modal, ResourceState, useResource } from "./ui";
import Bookings from "./Bookings";
import Catalog from "./Catalog";
import Dashboard, { Analytics } from "./Dashboard";
import { Directory, Site } from "./Editor";
import Operations from "./Operations";
import "./admin.css";

const sections = [
  [
    "Workspace",
    [
      ["", "Overview", LayoutDashboard],
      ["bookings", "Appointments", CalendarDays],
      ["messages", "Inbox", Inbox],
    ],
  ],
  [
    "Website",
    [
      ["site", "Site editor", PanelsTopLeft],
      ["clinics", "Clinics", MapPin],
      ["guides", "Care guides", BookOpen],
      ["breeds", "Breed library", PawPrint],
      ["products", "Shop links", ShoppingBag],
    ],
  ],
  [
    "Management",
    [
      ["analytics", "Analytics", ChartNoAxesCombined],
      ["users", "People", UsersRound],
      ["audit", "Activity log", History],
      ["archive", "Archive", Archive],
    ],
  ],
];
const current =
  location.pathname === "/add-product"
    ? "archive"
    : location.pathname.split("/")[2] || "";
const title =
  sections
    .flatMap(([, items]) => items)
    .find(([key]) => key === current)?.[1] || "Admin";

function Navigation({ onLogout, busy }) {
  return (
    <nav aria-label="Administration">
      {sections.map(([group, links]) => (
        <div key={group}>
          <h2 className="za-eyebrow">{group}</h2>
          {links.map(([key, label, Icon]) => (
            <a
              key={key}
              href={key ? "/admin/" + key : "/admin"}
              aria-current={current === key ? "page" : undefined}
            >
              <Icon size={18} aria-hidden />
              {label}
            </a>
          ))}
        </div>
      ))}
      <button disabled={busy} onClick={onLogout}>
        <LogOut size={18} aria-hidden />
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </nav>
  );
}

function Workspace({ user }) {
  switch (current) {
    case "":
      return <Dashboard user={user} />;
    case "bookings":
      return <Bookings />;
    case "analytics":
      return <Analytics />;
    case "site":
      return <Site />;
    case "clinics":
    case "guides":
    case "breeds":
    case "products":
      return <Directory kind={current} />;
    case "users":
    case "messages":
    case "audit":
      return <Operations kind={current} />;
    case "archive":
      return (
        <Catalog
          kind={
            new URLSearchParams(location.search).get("library") === "breeds"
              ? "breeds"
              : "products"
          }
        />
      );
    default:
      return (
        <div className="za-state">
          <h1>Page unavailable</h1>
          <a href="/admin">Back to overview</a>
        </div>
      );
  }
}

export default function AdminApp() {
  const session = useResource("/api/session-user");
  const user = session.data?.user;
  const [menu, setMenu] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = title + " · ZenTail Admin";
    document.body.classList.add("zentail-admin-body");
    return () => document.body.classList.remove("zentail-admin-body");
  }, []);

  async function logout() {
    setBusy(true);
    setMenu(false);
    try {
      await api("/api/user/logout", { method: "POST", body: {} });
      location.replace("/");
    } catch (err) {
      setLogoutError(err.message);
      setBusy(false);
    }
  }

  const nav = <Navigation onLogout={logout} busy={busy} />;
  return (
    <div className="za-app">
      <a className="za-skip" href="#za-main">
        Skip to content
      </a>
      <ResourceState resource={session}>
        {user?.role !== "admin" ? (
          <div className="za-state">
            <h1>Administrator access required</h1>
            <a className="za-btn" href="/login">
              Sign in
            </a>
          </div>
        ) : (
          <>
            <aside className="za-sidebar">
              <a className="za-brand" href="/admin">
                <img
                  alt=""
                  src="/static/pets/mark.svg"
                  width="36"
                  height="36"
                />
                ZenTail
              </a>
              {nav}
            </aside>
            {menu && (
              <Modal title="Administration" onClose={() => setMenu(false)}>
                {nav}
              </Modal>
            )}
            <div className="za-workspace">
              <header className="za-topbar">
                <button
                  className="za-mobile-menu za-icon-btn"
                  aria-label="Open navigation"
                  aria-haspopup="dialog"
                  onClick={() => setMenu(true)}
                >
                  <Menu size={22} />
                </button>
                <div className="za-breadcrumb">
                  <a href="/admin">Admin</a>
                  <ChevronRight size={15} aria-hidden />
                  <strong>{title}</strong>
                </div>
                <a
                  className="za-text-btn"
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View site <ArrowUpRight size={17} aria-hidden />
                </a>
                <span
                  className="za-account"
                  title={user.name}
                  aria-label={user.name}
                >
                  {user.name?.slice(0, 1).toUpperCase() || "A"}
                </span>
              </header>
              <main id="za-main" className="za-main">
                <p className="za-error-text" role="alert">
                  {logoutError}
                </p>
                <Workspace user={user} />
                <footer className="za-footer">
                  <span>ZenTail Admin</span>
                  <a href="/privacy">Privacy</a>
                </footer>
              </main>
            </div>
          </>
        )}
      </ResourceState>
    </div>
  );
}
