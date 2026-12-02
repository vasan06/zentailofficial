import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
export const navigation = [
  ["/home", "HOME"],
  ["/products", "PRODUCTS"],
  ["/breeds", "BREEDS"],
  ["/vet-locator", "VET LOCATOR"],
  ["/book-slot", "BOOK SLOT"],
  ["/about", "ABOUT US"],
];
export default function Header() {
  const accountRef = useRef(null);
  const [flash, setFlash] = useState("");
  useEffect(() => {
    const close = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccount(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(""), 450);
    return () => clearTimeout(timer);
  }, [flash]);
  const [night, setNight] = useState(
    document.body.classList.contains("night-mode"),
  );
  const [account, setAccount] = useState(false);
  const [error, setError] = useState("");
  function toggleTheme() {
    const value = !night;
    setFlash(value ? "animate-dark" : "animate-light");
    setNight(value);
    document.body.classList.toggle("night-mode", value);
    try {
      localStorage.setItem("zentail-theme", value ? "night" : "day");
    } catch {
      /* Storage may be disabled. */
    }
  }
  async function logout(event) {
    event.preventDefault();
    try {
      await api("/api/user/logout", { method: "POST" });
      window.location.assign("/");
    } catch (failure) {
      setError(failure.message);
    }
  }
  return (
    <header className="zentail-header">
      <div id="theme-animation-overlay" className={flash} aria-hidden="true" />
      <div className="zentail-header-top">
        <div className="header-section section-left">
          <span className="zentail-title">ZENTAIL</span>
        </div>
        <div className="header-section section-center">
          <div className="zentail-logo">
            <img src="/static/images/combain.png" alt="ZenTail Logo" />
          </div>
        </div>
        <div className="header-section section-right">
          <div className="zentail-account-theme">
            <div
              ref={accountRef}
              className={`roll-btn account-roll ${account ? "account-open" : ""}`}
            >
              <a
                href="/"
                className="slide-btn logout-btn"
                id="logoutBtn"
                onClick={logout}
              >
                <span>Logout</span>
                <i
                  className="fa-solid fa-right-from-bracket"
                  aria-hidden="true"
                />
              </a>
              <button
                type="button"
                className="icon-btn account-btn"
                id="accountToggle"
                aria-label="Account options"
                aria-expanded={account}
                onClick={() => setAccount(!account)}
              >
                <i className="fa-solid fa-user" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className="icon-btn theme-btn"
              id="themeToggle"
              aria-label={night ? "Use light theme" : "Use dark theme"}
              onClick={toggleTheme}
            >
              <i
                className={`fa-solid ${night ? "fa-moon" : "fa-sun"}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
      <nav aria-label="Main navigation">
        <ul>
          {navigation.map(([href, label]) => (
            <li key={href}>
              <a
                href={href}
                className={location.pathname === href ? "active" : ""}
                aria-current={location.pathname === href ? "page" : undefined}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {error && <p role="alert">{error}</p>}
    </header>
  );
}
