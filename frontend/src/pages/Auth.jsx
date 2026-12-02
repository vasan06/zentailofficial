import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
export default function Auth({ signup = false }) {
  const dog = useRef();
  const cursor = useRef();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    const move = (event) => {
      if (cursor.current)
        cursor.current.style.transform = `translate(${event.clientX + window.innerWidth / 40 - 60}px, ${event.clientY + window.innerHeight / 40 - 60}px)`;
      if (!dog.current) return;
      const rect = dog.current.getBoundingClientRect();
      const angle = Math.atan2(
        event.clientY - rect.top - rect.height / 2,
        event.clientX - rect.left - rect.width / 2,
      );
      dog.current.querySelectorAll(".pupil").forEach((p) => {
        p.style.transform = `translate(${Math.cos(angle) * 4}px, ${Math.sin(angle) * 4}px)`;
      });
    };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, []);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setSuccess(false);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await api(`/api/user/${signup ? "register" : "login"}`, {
        method: "POST",
        body: data,
      });
      if (signup) {
        setSuccess(true);
        setMessage("Account created successfully. You can now log in.");
      } else
        window.location.assign(
          response.user?.role === "admin" ? "/admin" : "/home",
        );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="dog-cursor-layer" ref={cursor} aria-hidden="true" />
      <div className="idle" id="dog" ref={dog} aria-hidden="true">
        <div className="dog-head">
          <div
            className="ear left"
            onClick={(e) => {
              const ear = e.currentTarget;
              ear.classList.add("ear-clicked");
              setTimeout(() => ear.classList.remove("ear-clicked"), 350);
            }}
          />
          <div
            className="ear right"
            onClick={(e) => {
              const ear = e.currentTarget;
              ear.classList.add("ear-clicked");
              setTimeout(() => ear.classList.remove("ear-clicked"), 350);
            }}
          />
          <div className="face">
            <div className="eye left">
              <div className="pupil" />
            </div>
            <div className="eye right">
              <div className="pupil" />
            </div>
            <div className="muzzle">
              <div className="nose" />
              <div className="mouth" />
            </div>
          </div>
        </div>
        <div className="dog-body">
          <div className="leg front left" />
          <div className="leg front right" />
          <div className="leg back left" />
          <div className="leg back right" />
          <div className="tail" />
        </div>
      </div>
      <div className="background-container">
        <div className="gradient-overlay" />
        <ul className="pet-bubbles">
          {[
            "🐾",
            "🦴",
            "🐈",
            "🐕",
            "🐾",
            "🦴",
            "🐈",
            "🐕",
            "🐾",
            "🦴",
            "🐈",
            "🐕",
            "🐾",
            "🦴",
          ].map((pet, i) => (
            <li key={i}>{pet}</li>
          ))}
        </ul>
      </div>
      <div className="auth-page-center">
        <div className="login-wrapper">
          <div className="login-wrapper">
            <div
              id={signup ? "signup-card" : "login-card"}
              className="glassmorphism-card"
            >
              <br />
              <br />
              {signup && <br />}
              <h1
                className="logo-text"
                style={
                  signup
                    ? { color: "white" }
                    : {
                        fontFamily: "'Micro 5', sans-serif",
                        fontSize: "clamp(1.8rem, 4vw, 4.5rem)",
                        letterSpacing: 2,
                        color: "whitesmoke",
                      }
                }
              >
                {signup ? "Sign Up" : "Zentail"}
              </h1>
              <p className="tagline" style={{ color: "white" }}>
                {signup
                  ? "Start your Zentail journey today!"
                  : "Your Pets' Happy Place Awaits!"}
              </p>
              <form
                id={signup ? "signup-form" : "login-form"}
                onSubmit={submit}
              >
                {signup && (
                  <div className="input-group">
                    <label htmlFor="name" style={{ color: "white" }}>
                      Pet Parent Name
                    </label>
                    <input
                      id="name"
                      name="name"
                      autoComplete="name"
                      placeholder="Your Name"
                      maxLength={100}
                      required
                    />
                  </div>
                )}
                <div className="input-group">
                  <label htmlFor="email" style={{ color: "white" }}>
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Fido@example.com"
                    maxLength={254}
                    required
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="password" style={{ color: "white" }}>
                    {signup ? "Choose Password" : "Password"}
                  </label>
                  <input
                    onFocus={() => dog.current?.classList.add("dog-hide-eyes")}
                    onBlur={() =>
                      dog.current?.classList.remove("dog-hide-eyes")
                    }
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    placeholder="••••••••"
                    minLength={signup ? 8 : undefined}
                    maxLength={128}
                    required
                  />
                </div>
                <button type="submit" className="login-btn" disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : signup
                      ? "Register & Unleash Fun "
                      : "Leap into Zentail "}
                  <span className="arrow-icon">→</span>
                </button>
              </form>
              {message && (
                <p
                  className={success ? "auth-success" : "error-msg"}
                  role={success ? "status" : "alert"}
                >
                  {message}
                </p>
              )}
              <br />
              <div className="divider" style={{ color: "white" }}>
                OR
              </div>
              <br />
              <p className="footer-text" style={{ color: "white" }}>
                {signup
                  ? "Already part of the pack? "
                  : "Don't have an account? "}
                <a href={signup ? "/" : "/create-account"}>
                  {signup ? "Go to Login" : "Create a Happy Account"}
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
