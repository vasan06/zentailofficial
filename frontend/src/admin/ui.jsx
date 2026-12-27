import React, { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
export function Icon({ name, size = 20 }) {
  const paths = {
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    calendar: "M4 5h16v16H4z M8 3v4 M16 3v4 M4 11h16",
    box: "m3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10",
    paw: "M7 14c-3 4-1 7 2 5 2-1 4-1 6 0 3 2 5-1 2-5-3-5-7-5-10 0 M5 9a1 2 0 1 0 0-4 1 2 0 1 0 0 4 M10 7a1 2 0 1 0 0-4 1 2 0 1 0 0 4 M15 7a1 2 0 1 0 0-4 1 2 0 1 0 0 4 M20 9a1 2 0 1 0 0-4 1 2 0 1 0 0 4",
    chart: "M4 3v18h17 M8 16v-4 M13 16V8 M18 16V5",
    arrow: "M5 12h14 M14 7l5 5-5 5",
    plus: "M12 5v14 M5 12h14",
    search: "M10 17a7 7 0 1 0 0-14 7 7 0 1 0 0 14 M15 15l6 6",
    close: "m6 6 12 12 M6 18 18 6",
    refresh: "M20 8a8 8 0 1 0 0 8 M20 3v5h-5",
    logout: "M9 4H4v16h5 M9 12h12 M16 7l5 5-5 5",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.paw} />
    </svg>
  );
}
export function useResource(url) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  async function reload() {
    const id = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const value = await api(url);
      if (id === sequence.current) setData(value);
    } catch (e) {
      if (id === sequence.current) setError(e.message);
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    reload();
    return () => {
      sequence.current++;
    };
  }, [url]);
  return { data, error, loading, reload };
}
export function ResourceState({
  resource,
  children,
  empty = false,
  emptyText = "No records yet.",
}) {
  if (resource.loading && !resource.data)
    return (
      <div className="za-state" role="status">
        <span className="za-spinner" />
        Loading records…
      </div>
    );
  if (resource.error)
    return (
      <div className="za-state za-error" role="alert">
        <h3>Couldn’t load this view</h3>
        <p>{resource.error}</p>
        <button className="za-btn" onClick={resource.reload}>
          Try again
        </button>
      </div>
    );
  if (empty)
    return (
      <div className="za-state">
        <Icon name="paw" size={32} />
        <h3>{emptyText}</h3>
        <p>New records will appear here.</p>
      </div>
    );
  return children;
}
export function Badge({ status = "pending" }) {
  return (
    <span className={`za-badge za-${String(status).toLowerCase()}`}>
      {status}
    </span>
  );
}
export function Search({ value, onChange, placeholder = "Search records" }) {
  const ref = useRef();
  return (
    <div className="za-search">
      <Icon name="search" />
      <input
        ref={ref}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            ref.current.focus();
          }}
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
export function Modal({ title, children, onClose, busy = false }) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    ref.current.showModal();
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prior;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="za-modal"
      aria-labelledby="za-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="za-modal-head">
        <h2 id="za-dialog-title">{title}</h2>
        <button
          autoFocus
          className="za-icon-btn"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({ label, name, error, children, ...props }) {
  return (
    <div className="za-field">
      <label htmlFor={`za-${name}`}>{label}</label>
      {children || (
        <input
          id={`za-${name}`}
          name={name}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `za-${name}-error` : undefined}
          {...props}
        />
      )}
      <span className="za-field-error" id={`za-${name}-error`}>
        {error || "\u00a0"}
      </span>
    </div>
  );
}
export function Pager({ page, setPage, total, size = 10 }) {
  const pages = Math.max(1, Math.ceil(total / size));
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);
  return (
    <div className="za-pagination">
      <span>
        {total.toLocaleString("en-IN")} records · Page {page} of {pages}
      </span>
      <div>
        <button
          className="za-btn za-secondary"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>
        <button
          className="za-btn za-secondary"
          disabled={page >= pages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
export function useListState() {
  const params = new URLSearchParams(location.search);
  const [query, setQuery] = useState(params.get("q") || ""),
    [filter, setFilter] = useState(params.get("status") || "all"),
    [page, setPage] = useState(Math.max(1, Number(params.get("page")) || 1));
  useEffect(() => {
    const p = new URLSearchParams();
    if (
      query &&
      ![
        "/admin/users",
        "/admin/messages",
        "/admin/audit",
        "/admin/bookings",
      ].includes(location.pathname)
    )
      p.set("q", query);
    if (
      location.pathname === "/admin/archive" &&
      params.get("library") === "breeds"
    )
      p.set("library", "breeds");
    if (filter !== "all") p.set("status", filter);
    if (page > 1) p.set("page", page);
    history.replaceState(null, "", location.pathname + (p.size ? "?" + p : ""));
  }, [query, filter, page]);
  return {
    query,
    setQuery: (v) => {
      setQuery(v);
      setPage(1);
    },
    filter,
    setFilter: (v) => {
      setFilter(v);
      setPage(1);
    },
    page,
    setPage,
  };
}
export const records = (value) =>
  Array.isArray(value) ? value : value?.items || value?.appointments || [];
export const urgent = (a) =>
  /accident|vomiting|injury|bleeding|emergency|fracture|surgery/i.test(
    a.reason || "",
  );
export const statusOf = (a) =>
  a.cancelled
    ? "cancelled"
    : a.status === "confirmed" && a.consulted
      ? "consulted"
      : String(a.status || "pending").toLowerCase();

export function ConfirmAction({
  title,
  action,
  children,
  onClose,
  onConfirm,
  danger = true,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <div className="za-modal-body">
        <p>{children}</p>
        <p role="alert" className="za-error-text">
          {error}
        </p>
      </div>
      <div className="za-modal-actions">
        <button
          className="za-btn za-secondary"
          disabled={busy}
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          className={danger ? "za-btn za-danger" : "za-btn"}
          disabled={busy}
          onClick={submit}
        >
          {busy ? "Saving…" : action}
        </button>
      </div>
    </Modal>
  );
}

export function useUnsavedChanges(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const guard = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    addEventListener("beforeunload", guard);
    return () => removeEventListener("beforeunload", guard);
  }, [dirty]);
}
