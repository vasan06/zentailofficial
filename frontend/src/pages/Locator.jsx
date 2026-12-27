import { useState } from "react";
import {
  MapPin,
  LocateFixed,
  Phone,
  Navigation,
  ArrowUpRight,
  Stethoscope,
  ExternalLink,
} from "lucide-react";
import { matches, nearby } from "../lib/pets";
import { Empty, PageIntro, SearchBox, VisitLink } from "../components/Common";

export default function Locator({ clinics, site }) {
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const cities = [...new Set(clinics.map((c) => c.city))].sort();
  const results = nearby(
    clinics.filter((c) => matches(c, query)),
    origin,
  );
  function locate() {
    const unavailable = () => {
      setStatus("Location unavailable. Search by name or choose a city below.");
      setBusy(false);
    };
    if (!navigator.geolocation) {
      unavailable();
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setOrigin(coords);
        setStatus(
          "Sorted by straight-line distance. Clinics without coordinates are listed last.",
        );
        setBusy(false);
      },
      unavailable,
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
  }
  return (
    <section className="wrap page">
      <PageIntro title={site.clinicsTitle}>
        {site.clinicsIntro} For urgent care, call a clinic directly.
      </PageIntro>
      <div className="tools">
        <SearchBox value={query} set={setQuery} label="Clinic, area or city" />
        {origin ? (
          <button
            className="btn secondary"
            onClick={() => {
              setOrigin(null);
              setStatus("");
            }}
          >
            Clear location
          </button>
        ) : (
          <button
            className="btn"
            id="locateBtn"
            disabled={busy}
            onClick={locate}
          >
            <LocateFixed size={18} />
            {busy ? "Locating…" : "Use my location"}
          </button>
        )}
      </div>
      {status && (
        <p role="status" className="hint">
          {status}
        </p>
      )}
      <div className="filters">
        {["", ...cities].map((city) => (
          <button
            key={city}
            aria-pressed={city === query}
            onClick={() => setQuery(city)}
          >
            {city || "All cities"}
          </button>
        ))}
      </div>
      <div className="clinic-grid">
        {results.map((c) => (
          <article className="clinic" key={c.id}>
            {c.image && (
              <img
                src={c.image}
                alt=""
                className="clinic-image"
                loading="lazy"
                onError={(e) => (e.target.hidden = true)}
              />
            )}
            <div className="clinic-title">
              <span className="stamp">
                <Stethoscope size={24} />
              </span>
              <div>
                <small className="kicker">
                  {c.city}
                  {c.km != null && " · " + c.km.toFixed(1) + " km"}
                </small>
                <h2>{c.name}</h2>
              </div>
            </div>
            <div className="address">
              <MapPin size={18} />
              {c.address}
            </div>
            <p>{c.summary}</p>
            <div className="clinic-links">
              <a href={"tel:" + c.phone}>
                <Phone size={15} />
                {c.phone}
              </a>
              <a
                href={
                  "https://www.google.com/maps/dir/?api=1&destination=" +
                  encodeURIComponent(c.address)
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <Navigation size={15} />
                Directions
              </a>
              <a href={c.source} target="_blank" rel="noopener noreferrer">
                Listing <ExternalLink size={14} />
              </a>
            </div>
            <div className="actions">
              <VisitLink id={c.id} />
              {c.booking && (
                <a
                  href={c.booking}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text"
                >
                  Clinic website <ArrowUpRight size={18} />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      {!results.length && (
        <Empty reset={() => setQuery("")}>
          No listed clinics here yet.{" "}
          <a className="text" href="/contact">
            Suggest one
          </a>
        </Empty>
      )}
      <div className="note">
        <p>
          Visit requests go to the ZenTail team for follow-up. The clinic must
          confirm availability. Call to check hours and which animals the clinic
          treats.
        </p>
        <a
          className="text"
          target="_blank"
          rel="noopener noreferrer"
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(
              "veterinary clinics " + (query.trim() || "near me"),
            )
          }
        >
          Find more clinics on Google Maps <ArrowUpRight size={17} />
        </a>
      </div>
    </section>
  );
}
