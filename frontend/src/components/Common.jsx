import { useRef, useEffect, useState } from "react";
import { X, Search, PawPrint, ArrowRight } from "lucide-react";
import { groups } from "../lib/pets";

export function Pet({ species, image }) {
  const [failed, setFailed] = useState(false);
  const index = Object.keys(groups).indexOf(species);
  if (image && !failed)
    return (
      <img
        className="art"
        loading="lazy"
        alt=""
        src={image}
        onError={() => setFailed(true)}
      />
    );
  if (index < 0) return <PawPrint aria-hidden size={44} />;
  return (
    <span
      aria-hidden="true"
      className="pet-art"
      style={{
        backgroundImage: "url(/static/pets/companions.webp)",
        backgroundPosition:
          ((index % 4) * 100) / 3 + "% " + (index < 4 ? "0%" : "100%"),
      }}
    />
  );
}

export function SpeciesOptions() {
  return (
    <>
      {Object.entries(groups).map(([id, [, name]]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
      <option value="other">Other</option>
    </>
  );
}

export function SearchBox({ value, set, label }) {
  return (
    <label className="search">
      <Search size={20} aria-hidden />
      <input
        type="search"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}

export function Empty({ children, reset }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {reset && (
        <button className="text" onClick={reset}>
          Clear filters <X size={16} />
        </button>
      )}
    </div>
  );
}

export function ErrorNotice({ error }) {
  if (!error) return null;
  return (
    <p className="error" role="alert">
      {error.message || error}
    </p>
  );
}

export function Resource({ state, children }) {
  if (state.error)
    return (
      <div className="empty">
        <ErrorNotice error={state.error} />
        <button className="btn" onClick={state.reload}>
          Try again
        </button>
      </div>
    );
  if (state.loading && !state.data) return <p role="status">Loading…</p>;
  return children;
}

export function Dialog({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog
      className="sheet"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <button className="close" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function PageIntro({ title, children }) {
  return (
    <div className="intro">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Paragraphs({ body }) {
  return body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>);
}

export function VisitLink({ id }) {
  return (
    <a className="btn" href={"/book-slot?clinic=" + id}>
      Request visit <ArrowRight size={18} aria-hidden />
    </a>
  );
}
