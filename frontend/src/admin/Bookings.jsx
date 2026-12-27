import React, { useState } from "react";
import { api } from "../lib/api";
import {
  useResource,
  ResourceState,
  records,
  urgent,
  statusOf,
  Badge,
  Search,
  Pager,
  Modal,
  Field,
  useListState,
} from "./ui";
const actionNames = {
  approve: "Approve",
  cancel: "Cancel appointment",
  reopen: "Reopen",
  consulted: "Mark consulted",
  complete: "Complete",
  delete: "Delete appointment",
};
export default function Bookings() {
  const resource = useResource("/api/admin/fetch_bookings");
  const list = records(resource.data);
  const { query, setQuery, filter, setFilter, page, setPage } = useListState();
  const [selected, setSelected] = useState(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const filtered = list
    .filter(
      (a) =>
        (filter === "all" ||
          (filter === "urgent"
            ? urgent(a) && !["cancelled", "completed"].includes(statusOf(a))
            : statusOf(a) === filter)) &&
        `${a.pet_name} ${a.owner_name} ${a.clinic_name} ${a.email}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(urgent(b)) - Number(urgent(a)) ||
        `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`),
    );
  async function execute() {
    if (busy) return;
    if (selected.action === "cancel" && !reason.trim()) {
      setError("Enter a cancellation reason for the pet owner.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api(
        `/admin/appointments/${selected.action}/${encodeURIComponent(selected.item._id)}`,
        {
          method: "POST",
          body: selected.action === "cancel" ? { reason } : {},
        },
      );
      setNotice(
        `${actionNames[selected.action]}: ${selected.item.pet_name}. Saved successfully.${result.notification_sent === false ? " Email delivery failed; contact the owner directly." : ""}`,
      );
      setSelected(null);
      resource.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function choose(item, action) {
    setSelected({ item, action });
    setReason("");
    setError("");
  }
  return (
    <>
      <div className="za-page-heading">
        <div>
          <p className="za-eyebrow">Care coordination</p>
          <h1>Appointments</h1>
          <p>Check availability with the clinic before approving a request.</p>
        </div>
        <button
          className="za-btn za-secondary"
          onClick={resource.reload}
          disabled={resource.loading}
        >
          Refresh
        </button>
      </div>
      <div className="za-notice" role="status">
        {notice}
      </div>
      <section className="za-panel">
        <div className="za-toolbar">
          <Search
            value={query}
            onChange={setQuery}
            placeholder="Search pets, owners or clinics"
          />
          <label className="za-filter">
            Status
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              {[
                "all",
                "urgent",
                "pending",
                "confirmed",
                "consulted",
                "completed",
                "cancelled",
              ].map((s) => (
                <option key={s} value={s}>
                  {s === "all"
                    ? "All appointments"
                    : s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ResourceState
          resource={resource}
          empty={!filtered.length}
          emptyText={
            query || filter !== "all"
              ? "No matching appointments"
              : "No appointments yet"
          }
        >
          <div className="za-booking-list">
            {filtered.slice((page - 1) * 10, page * 10).map((a) => (
              <article
                className={`za-booking ${urgent(a) && !["completed", "cancelled"].includes(statusOf(a)) ? "za-booking-urgent" : ""}`}
                key={a._id}
              >
                <div className="za-pet-mark" aria-hidden="true">
                  {(a.pet_name || "P").slice(0, 1).toUpperCase()}
                </div>
                <div className="za-booking-main">
                  <div className="za-row">
                    <h3>{a.pet_name || "Unnamed pet"}</h3>
                    <Badge status={statusOf(a)} />
                    {urgent(a) &&
                      !["completed", "cancelled"].includes(statusOf(a)) && (
                        <span className="za-urgent-label">
                          Needs urgent review
                        </span>
                      )}
                  </div>
                  <p>
                    {a.owner_name} <span>·</span> {a.pet_type} <span>·</span>{" "}
                    {a.clinic_name}
                  </p>
                  <p className="za-reason">
                    {a.reason || "No reason supplied"}
                  </p>
                  {a.cancel_reason && (
                    <p className="za-cancel-reason">
                      Cancellation: {a.cancel_reason}
                    </p>
                  )}
                  <div className="za-contact">
                    <a href={`mailto:${a.email}`}>{a.email}</a>
                    {a.contact || a.phone ? (
                      <a
                        href={`tel:${String(a.contact || a.phone).replace(/[^+\d]/g, "")}`}
                      >
                        {a.contact || a.phone}
                      </a>
                    ) : null}
                  </div>
                </div>
                <div className="za-booking-date">
                  <strong>{a.date || "Date unavailable"}</strong>
                  <span>{a.time || "Time unavailable"}</span>
                </div>
                <div className="za-booking-actions">
                  {statusOf(a) === "pending" && (
                    <button
                      className="za-btn"
                      onClick={() => choose(a, "approve")}
                    >
                      Approve
                    </button>
                  )}
                  {statusOf(a) === "confirmed" && !a.consulted && (
                    <button
                      className="za-btn"
                      onClick={() => choose(a, "consulted")}
                    >
                      Mark consulted
                    </button>
                  )}
                  {["confirmed", "consulted"].includes(statusOf(a)) && (
                    <button
                      className="za-btn za-secondary"
                      onClick={() => choose(a, "complete")}
                    >
                      Complete
                    </button>
                  )}
                  {!["cancelled", "completed"].includes(statusOf(a)) && (
                    <button
                      className="za-text-btn za-danger-text"
                      onClick={() => choose(a, "cancel")}
                    >
                      Cancel
                    </button>
                  )}
                  {["cancelled", "completed"].includes(statusOf(a)) && (
                    <button
                      className="za-btn za-secondary"
                      onClick={() => choose(a, "reopen")}
                    >
                      Reopen
                    </button>
                  )}
                  <button
                    className="za-text-btn za-danger-text"
                    onClick={() => choose(a, "delete")}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={filtered.length} />
        </ResourceState>
      </section>
      {selected && (
        <Modal
          title={`${actionNames[selected.action]}?`}
          onClose={() => setSelected(null)}
          busy={busy}
        >
          <div className="za-modal-body">
            <p>
              <strong>{selected.item.pet_name}</strong> ·{" "}
              {selected.item.owner_name}
              <br />
              {selected.item.date} at {selected.item.time}
            </p>
            <p>
              {selected.action === "delete"
                ? "This permanently removes the appointment record. This cannot be undone."
                : selected.action === "cancel"
                  ? "The appointment will be cancelled. Include a clear reason for the owner."
                  : selected.action === "approve"
                    ? "Only approve after the clinic confirms this time. This updates the owner’s request in ZenTail."
                    : `This will update the appointment to ${selected.action === "reopen" ? "pending" : selected.action === "complete" ? "completed" : "consulted"}.`}
            </p>
            {selected.action === "cancel" && (
              <Field
                name="reason"
                label="Cancellation reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
                error={error}
              />
            )}
            <p role="alert" className="za-error-text">
              {error}
            </p>
          </div>
          <div className="za-modal-actions">
            <button
              className="za-btn za-secondary"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Keep appointment
            </button>
            <button
              className={`za-btn ${["delete", "cancel"].includes(selected.action) ? "za-danger" : ""}`}
              disabled={busy}
              onClick={execute}
            >
              {busy ? "Saving…" : actionNames[selected.action]}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
