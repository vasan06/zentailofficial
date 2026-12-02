import { useState } from "react";
import { api } from "../lib/api";
import { useResource } from "../lib/useResource";
import ResourceState from "../components/ResourceState";
import Modal from "../components/Modal";
import clinics from "../data/clinics.json";
export default function Booking() {
  const resource = useResource("/api/my-appointments");
  const session = useResource("/api/session-user");
  const email = (session.data?.user || session.data)?.email || "";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(false);
  const [clinic, setClinic] = useState(
      new URLSearchParams(location.search).get("clinic") || "",
    ),
    [suggest, setSuggest] = useState(false),
    [all, setAll] = useState(false);
  const matching = clinics.filter((c) =>
    (c.name + " " + c.address).toLowerCase().includes(clinic.toLowerCase()),
  );
  const appointments = resource.data || [];
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    data.time = `${data.hour}:${data.minute} ${data.meridiem}`;
    setBusy(true);
    setError("");
    try {
      await api("/api/appointments", { method: "POST", body: data });
      setSuccess(true);
      form.reset();
      setClinic("");
      resource.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const field = (name, label, type = "text", required = true) => (
    <div className="vet-appt-field" key={name}>
      <label htmlFor={name}>
        {label}
        {required && <span>*</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        maxLength={name === "phone" ? 40 : 200}
      />
    </div>
  );
  return (
    <>
      <section className="vet-appt-section">
        <h2 className="vet-appt-title">Book a Vet Appointment</h2>
        <p className="vet-appt-subtitle">
          Tell us about your pet and when you’d like to visit. The clinic will
          confirm your slot.
        </p>
        <form className="vet-appt-form" onSubmit={submit}>
          {field("owner_name", "Owner Name")}
          {field("phone", "Phone Number", "tel")}
          <div className="vet-appt-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              readOnly
            />
            <small>Uses your signed-in account email.</small>
          </div>
          {field("pet_name", "Pet Name")}
          <div className="vet-appt-field">
            <label htmlFor="pet_type">
              Pet Type<span>*</span>
            </label>
            <select id="pet_type" name="pet_type" required defaultValue="">
              <option value="">Select pet</option>
              {["Dog", "Cat", "Bird", "Rabbit", "Other"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {field("breed", "Breed (optional)", "text", false)}
          <div className="vet-appt-field vet-appt-field-full">
            <label htmlFor="clinic_name">
              Preferred Clinic<span>*</span>
            </label>
            <div className="clinic-autocomplete">
              <input
                id="clinic_name"
                name="clinic_name"
                placeholder="Start typing clinic or area..."
                required
                maxLength={200}
                value={clinic}
                onChange={(e) => {
                  setClinic(e.target.value);
                  setSuggest(true);
                  setAll(false);
                }}
                onFocus={() => setSuggest(true)}
                onBlur={() => setTimeout(() => setSuggest(false), 150)}
                aria-expanded={suggest}
              />
              {suggest && (
                <div
                  className="clinic-suggestions"
                  style={{ display: "block" }}
                >
                  {(all ? clinics : matching.slice(0, 5)).map((c, i) => (
                    <div key={i}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setClinic(c.name);
                          setSuggest(false);
                        }}
                      >
                        {c.name} — {c.address}
                      </button>
                    </div>
                  ))}
                  {!all && (
                    <div className="view-all">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setAll(true)}
                      >
                        View all clinics
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="vet-appt-row">
            <div className="vet-appt-field">
              <label htmlFor="date">
                Preferred Date<span>*</span>
              </label>
              <input
                id="date"
                name="date"
                type="date"
                className="appt-date"
                required
                min={new Intl.DateTimeFormat("en-CA", {
                  timeZone: "Asia/Kolkata",
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                }).format(new Date())}
              />
            </div>
          </div>
          <div className="vet-appt-field">
            <label htmlFor="hour">
              Preferred Time<span>*</span>
            </label>
            <div className="time-group">
              <select
                id="hour"
                name="hour"
                className="appt-time"
                defaultValue="10"
                required
              >
                {Array.from({ length: 12 }, (_, i) =>
                  String(i + 1).padStart(2, "0"),
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                name="minute"
                aria-label="Minute"
                className="appt-time"
                defaultValue="00"
                required
              >
                {Array.from({ length: 12 }, (_, i) =>
                  String(i * 5).padStart(2, "0"),
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <select
                name="meridiem"
                aria-label="AM or PM"
                className="appt-ampm"
              >
                <option>AM</option>
                <option>PM</option>
              </select>
            </div>
          </div>
          <div className="vet-appt-field vet-appt-field-full">
            <label htmlFor="reason">
              Reason for visit<span>*</span>
            </label>
            <textarea
              id="reason"
              name="reason"
              rows="3"
              required
              maxLength={2000}
              placeholder="Vaccination, checkup, surgery follow-up, injury, etc."
            />
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="vet-appt-actions">
            <button className="vet-appt-submit" disabled={busy}>
              {busy ? "Sending…" : "🐾 Book Appointment"}
            </button>
          </div>
        </form>
      </section>
      <section className="vet-appt-section">
        <h2 className="vet-appt-title">My Appointments</h2>
        <button type="button" onClick={resource.reload}>
          Refresh status
        </button>
        <ResourceState
          {...resource}
          empty={!appointments.length && "No appointments booked yet."}
        >
          <div id="appointment-list">
            {appointments.map((a) => (
              <article className="appt-card" key={a._id || a.id}>
                <span className={`status-badge status-${a.status}`}>
                  {a.status}
                </span>
                <div className="appt-info">
                  <h3>{a.pet_name}</h3>
                  <p>{a.clinic_name}</p>
                  <p>
                    {a.date} at {a.time}
                  </p>
                  {a.cancel_reason && (
                    <p>Cancellation reason: {a.cancel_reason}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </ResourceState>
      </section>
      {success && (
        <Modal
          className="vet-appt-popup-card"
          labelledBy="booking-success"
          onClose={() => setSuccess(false)}
        >
          <div className="vet-appt-paw">🐾</div>
          <h3 id="booking-success">Appointment Request Sent!</h3>
          <p>
            Your booking has been received. The clinic will confirm your slot
            shortly.
          </p>
          <button
            className="vet-appt-popup-close"
            onClick={() => setSuccess(false)}
          >
            Okay, got it
          </button>
        </Modal>
      )}
    </>
  );
}
export function AppointmentDetail({ id }) {
  const resource = useResource(`/api/appointments/${encodeURIComponent(id)}`);
  const a = resource.data;
  return (
    <main className="vet-appt-section">
      <h1>Appointment request</h1>
      <ResourceState {...resource}>
        {a && (
          <>
            <h2>{a.pet_name}</h2>
            <p>{a.clinic_name}</p>
            <p>
              {a.date} at {a.time}
            </p>
            <p>Status: {a.status}</p>
            {a.cancel_reason && <p>{a.cancel_reason}</p>}
          </>
        )}
      </ResourceState>
      <a href="/book-slot">View my appointments</a>
    </main>
  );
}
