import { useState, useEffect, useRef } from "react";
import { Menu, X, CircleUserRound, ArrowUpRight, ArrowUp } from "lucide-react";
export const navigation = {
  "/": "Home",
  "/care": "Pet care",
  "/breeds": "Breeds",
  "/vet-locator": "Clinics",
  "/products": "Shop",
  "/about": "About",
};

function Brand({ name }) {
  return (
    <a className="brand" href="/">
      <img alt="" src="/static/pets/mark.svg" width="43" height="43" />
      {name}
    </a>
  );
}

export function Header({ site, user, path }) {
  const [menu, setMenu] = useState(false);
  const header = useRef(),
    toggle = useRef();
  useEffect(() => {
    if (!menu) return;
    const hide = (e) => {
      if (!header.current.contains(e.target)) setMenu(false);
    };
    document.addEventListener("pointerdown", hide);
    document.addEventListener("focusin", hide);
    return () => {
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("focusin", hide);
    };
  }, [menu]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {site.notice && <p className="announcement">{site.notice}</p>}
      <header
        className="top"
        ref={header}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setMenu(false);
            toggle.current.focus();
          }
        }}
      >
        <div className="wrap toolbar">
          <Brand name={site.brand} />
          <button
            type="button"
            ref={toggle}
            className="toggle"
            aria-label={menu ? "Close menu" : "Open menu"}
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-controls="nav"
          >
            {menu ? <X /> : <Menu />}
          </button>
          <nav id="nav" className={menu ? "open" : ""} aria-label="Main">
            {Object.entries(navigation).map(([url, name]) => (
              <a
                key={url}
                href={url}
                aria-current={url === path ? "page" : undefined}
              >
                {name}
              </a>
            ))}
            <a className="on-mobile" href="/contact">
              Contact
            </a>
            {user?.role === "admin" && <a href="/admin">Admin</a>}
            {!user && (
              <a className="on-mobile" href="/login">
                Log in
              </a>
            )}
          </nav>
          <div className="member">
            {user ? (
              <a className="btn" href="/account">
                <CircleUserRound size={18} />
                My pets
              </a>
            ) : (
              <>
                <a className="login" href="/login">
                  Log in
                </a>
                <a className="btn" href="/create-account">
                  Sign up <ArrowUpRight size={17} />
                </a>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function Footer({ site }) {
  return (
    <footer className="bottom">
      <div className="wrap">
        <div className="foot-top">
          <div>
            <Brand name={site.brand} />
            <p>{site.footer}</p>
          </div>
          <div>
            <h3>Explore</h3>
            <a href="/care">Pet care</a>
            <a href="/breeds">Breed library</a>
            <a href="/products">Shop supplies</a>
            <a href="/play">Puppy playroom</a>
          </div>
          <div>
            <h3>Visits</h3>
            <a href="/vet-locator">Find a clinic</a>
            <a href="/account">My pets & visits</a>
            <a href="/contact">Contact us</a>
          </div>
          <div>
            <h3>{site.brand}</h3>
            <a href="/about">About us</a>
            <a href="/privacy">Privacy</a>
            {site.email && <a href={"mailto:" + site.email}>{site.email}</a>}
            {site.phone && <a href={"tel:" + site.phone}>{site.phone}</a>}
          </div>
        </div>
        <div className="legal">
          <span>
            © {new Date().getFullYear()} {site.brand}
          </span>
          <a href="#root">
            Back to top <ArrowUp size={17} />
          </a>
        </div>
      </div>
    </footer>
  );
}
