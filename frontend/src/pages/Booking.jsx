import { useState } from "react";
import { ArrowLeft, CalendarDays, Phone } from "lucide-react";
import { api } from "../lib/api";
import { useResource } from "../lib/useResource";
import { ErrorNotice, SpeciesOptions, Empty } from "../components/Common";

export default function Booking({ clinics, user, zone }) {
  const pets = useResource("/api/pets");
  const initial = new URLSearchParams(location.search).get("clinic");
  const [id, setId] = useState(initial ?? clinics[0]?.id);
  const clinic = clinics.find((c) => c.id === id);
  const [selected, setSelected] = useState("");
  const pet = pets.data?.find((item) => item.id === selected);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (busy || !clinic) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/appointments", {
        method: "POST",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      location.replace("/account");
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }
  if (!clinic)
    return (
      <section className="wrap page">
        <h1>Request a visit</h1>
        <Empty>
          This clinic is unavailable.{" "}
          <a href="/vet-locator" className="text">
            Select another clinic
          </a>
        </Empty>
      </section>
    );
  return (
    <section className="wrap page split align-start">
      <div className="copy">
        <a className="text" href="/vet-locator">
          <ArrowLeft size={17} />
          All clinics
        </a>
        <h1>Request a visit</h1>
        <h2>{clinic.name}</h2>
        <p>{clinic.address}</p>
        <a className="text" href={"tel:" + clinic.phone}>
          <Phone size={17} />
          {clinic.phone}
        </a>
        <p>
          Your request goes to ZenTail staff for follow-up. Wait for
          confirmation before travelling. Call the clinic directly for urgent
          care.
        </p>
      </div>
      <form className="form panel" onSubmit={submit}>
        <label>
          Clinic
          <select
            name="clinic_id"
            value={id}
            onChange={(e) => setId(e.target.value)}
          >
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            Your name
            <input
              name="owner_name"
              defaultValue={user.name}
              autoComplete="name"
              required
              maxLength={200}
            />
          </label>
          <label>
            Phone
            <input
              name="contact"
              autoComplete="tel"
              type="tel"
              required
              maxLength={40}
            />
          </label>
        </div>
        {pets.data?.length > 0 && (
          <label>
            Saved pet
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Enter pet details</option>
              {pets.data.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="pair" key={selected}>
          <label>
            Pet name
            <input
              name="pet_name"
              defaultValue={pet?.name}
              required
              maxLength={200}
            />
          </label>
          <label>
            Pet type
            <select name="pet_type" defaultValue={pet?.species || ""} required>
              <option value="" disabled>
                Choose pet
              </option>
              <SpeciesOptions />
            </select>
          </label>
          <label className="wide">
            Breed or species (optional)
            <input name="breed" defaultValue={pet?.breed} maxLength={200} />
          </label>
        </div>
        <div className="pair">
          <label>
            Date
            <input name="date" type="date" required />
          </label>
          <label>
            Preferred time ({zone === "Asia/Kolkata" ? "IST" : zone})
            <input name="time" type="time" required />
          </label>
        </div>
        <label>
          Reason for visit
          <textarea name="reason" rows={3} maxLength={2000} required />
        </label>
        <ErrorNotice error={error} />
        <button className="btn" disabled={busy}>
          <CalendarDays size={18} /> Send request
        </button>
      </form>
    </section>
  );
}
