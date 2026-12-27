import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "../lib/api";
import { destination } from "../lib/pets";
import { ErrorNotice } from "../components/Common";

export default function Auth({ signup = false }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [show, setShow] = useState(false);
  const params = new URLSearchParams(location.search);
  const next =
    destination(params.get("next")) ||
    destination(location.pathname + location.search);
  const suffix = next ? "?next=" + encodeURIComponent(next) : "";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const data = await api("/api/user/" + (signup ? "register" : "login"), {
        method: "POST",
        body,
      });
      if (signup)
        location.replace(
          "/login" + suffix + (suffix ? "&" : "?") + "registered=1",
        );
      else
        location.replace(
          next || (data.user.role === "admin" ? "/admin" : "/account"),
        );
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }
  return (
    <section className="wrap page split auth">
      <div className="art-panel">
        <img src="/static/pets/friends.webp" alt="" />
      </div>
      <form className="form" onSubmit={submit}>
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <p>
          {next.startsWith("/book-slot")
            ? "Sign in to continue your visit request."
            : "Keep pet profiles and visit requests together."}
        </p>
        {!signup && params.has("registered") && (
          <p role="status" className="success">
            Your account is ready. Log in to continue.
          </p>
        )}
        {signup && (
          <label>
            Name
            <input name="name" required autoComplete="name" maxLength={100} />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        <label>
          Password
          <span className="password">
            <input
              autoComplete={signup ? "new-password" : "current-password"}
              type={show ? "text" : "password"}
              name="password"
              minLength={signup ? 8 : 1}
              maxLength={128}
              required
            />
            <button
              type="button"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </span>
          {signup && <small>Use at least 8 characters.</small>}
        </label>
        <ErrorNotice error={error} />
        <button className="btn" disabled={busy}>
          {signup ? "Create account" : "Log in"} <ArrowRight size={18} />
        </button>
        <p>
          {signup ? "Already a member? " : "New here? "}
          <a
            className="text"
            href={(signup ? "/login" : "/create-account") + suffix}
          >
            {signup ? "Log in" : "Create an account"}
          </a>
        </p>
      </form>
    </section>
  );
}
