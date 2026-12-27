import { useState } from "react";
import { Mail, Phone, Send, MapPin, Check } from "lucide-react";
import { api } from "../lib/api";
import { Paragraphs, ErrorNotice } from "../components/Common";

export function About({ site }) {
  return (
    <section className="wrap page split">
      <div className="copy">
        <h1>About {site.brand}</h1>
        <Paragraphs body={site.about} />
        <div className="actions">
          <a className="btn" href="/vet-locator">
            <MapPin size={18} />
            Find a clinic
          </a>
          <a href="/contact" className="text">
            Contact us
          </a>
        </div>
      </div>
      <div className="art-panel">
        <img src="/static/pets/friends.webp" alt="A family of pets" />
      </div>
    </section>
  );
}

export function Privacy({ site }) {
  return (
    <section className="wrap page copy reading">
      <h1>Privacy at {site.brand}</h1>
      <h2>Accounts and visits</h2>
      <p>
        We store your name, email address and a password hash. A session cookie
        keeps you signed in. Pet profiles and visit requests are saved to your
        account. Staff can see account details and review your requests,
        including the contact number and visit reason. Only include information
        needed for your visit.
      </p>
      <h2>Location and browsing</h2>
      <p>
        Clinic distances are calculated on this device when you choose “Use my
        location”. Coordinates stay in this page and disappear when you leave.
        We record page visits and selected navigation clicks with timestamps.
        Account details, form entries and precise location are excluded from
        these counts.
      </p>
      <h2>Outside links</h2>
      <p>
        Retailers handle sales and payments. We may receive a commission from
        affiliate links. Retailers, map providers, linked clinics and sites that
        host images have their own privacy practices.
      </p>
      <h2>Managing your information</h2>
      <p>
        You can edit or remove pet profiles from My pets. Removing a profile
        leaves prior visit records intact. Contact submissions stay in the staff
        inbox until deleted. Use the contact form to request a correction or
        deletion of stored records.
      </p>
      <a className="btn" href="/contact">
        Contact us
      </a>
    </section>
  );
}

export function Contact({ site, user }) {
  const [error, setError] = useState(""),
    [status, setStatus] = useState("");
  async function send(e) {
    e.preventDefault();
    if (status === "sending") return;
    setError("");
    setStatus("sending");
    try {
      await api("/api/contact", {
        method: "POST",
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      setStatus("sent");
    } catch (err) {
      setStatus("");
      setError(err);
    }
  }
  return (
    <section className="wrap page split">
      <div className="copy">
        <h1>Contact us</h1>
        <p>{site.contactIntro}</p>
        {site.email && (
          <a className="text" href={"mailto:" + site.email}>
            <Mail size={18} />
            {site.email}
          </a>
        )}
        {site.phone && (
          <a className="text" href={"tel:" + site.phone}>
            <Phone size={18} />
            {site.phone}
          </a>
        )}
        <p>
          For urgent veterinary help, contact a{" "}
          <a className="text" href="/vet-locator">
            clinic directly
          </a>
          . This inbox is for website support.
        </p>
      </div>
      {status === "sent" ? (
        <div className="note" role="status">
          <Check />
          <h2>Message received</h2>
          <p>Your message is in the {site.brand} team’s inbox.</p>
          <button className="text" onClick={() => setStatus("")}>
            Send another message
          </button>
        </div>
      ) : (
        <form className="form panel" onSubmit={send}>
          <label>
            Name
            <input
              name="name"
              autoComplete="name"
              defaultValue={user?.name}
              maxLength={100}
              required
            />
          </label>
          <label>
            Email
            <input
              name="email"
              autoComplete="email"
              type="email"
              defaultValue={user?.email}
              maxLength={254}
              required
            />
          </label>
          <label>
            Message
            <textarea name="message" rows={5} maxLength={4000} required />
          </label>
          <ErrorNotice error={error} />
          <button className="btn" disabled={status === "sending"}>
            Send message <Send size={17} />
          </button>
        </form>
      )}
    </section>
  );
}
