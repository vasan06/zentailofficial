import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import {
  useResource,
  ResourceState,
  records,
  Search,
  Pager,
  Modal,
  Field,
  Icon,
  useListState,
} from "./ui";
const emptyProduct = {
  name: "",
  price: "",
  category: "Dog",
  type: "Food",
  brand: "",
  quantity: "",
  unit: "kg",
  image: "",
  marketplace_name: "",
  marketplace_url: "",
};
const emptyBreed = {
  name: "",
  species: "Dog",
  purpose: "",
  lifespan: "",
  about: "",
};
export default function Catalog({ kind }) {
  const isBreed = kind === "breeds";
  const noun = isBreed ? "breed" : "product";
  const resource = useResource(`/api/${kind}`);
  const { query, setQuery, page, setPage } = useListState();
  const [editing, setEditing] = useState(false),
    [draft, setDraft] = useState(isBreed ? emptyBreed : emptyProduct),
    [file, setFile] = useState(null),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState(null),
    [notice, setNotice] = useState("");
  const dirty =
    editing &&
    (JSON.stringify(draft) !==
      JSON.stringify(isBreed ? emptyBreed : emptyProduct) ||
      Boolean(file));
  const [discard, setDiscard] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const guard = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    addEventListener("beforeunload", guard);
    return () => removeEventListener("beforeunload", guard);
  }, [dirty]);
  function close() {
    if (dirty) setDiscard(true);
    else setEditing(false);
  }
  function reset() {
    setDraft(isBreed ? emptyBreed : emptyProduct);
    setFile(null);
    setErrors({});
    setError("");
    setEditing(false);
    setDiscard(false);
  }
  const filtered = records(resource.data).filter((x) =>
    `${x.name} ${x.category || x.species} ${x.brand || ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  function update(e) {
    setDraft({ ...draft, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  }
  const fields = isBreed
    ? [
        ["name", "Breed name"],
        ["species", "Species"],
        ["purpose", "Purpose (optional)"],
        ["lifespan", "Lifespan (optional)"],
        ["about", "About this breed (optional)"],
      ]
    : [
        ["name", "Product name"],
        ["price", "Price (₹)"],
        ["category", "Pet category"],
        ["type", "Product type (optional)"],
        ["brand", "Brand (optional)"],
        ["quantity", "Quantity"],
        ["unit", "Unit (optional)"],
        ["image", "Image URL"],
        ["marketplace_name", "Marketplace name (optional)"],
        ["marketplace_url", "Marketplace URL (optional)"],
      ];
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const invalid = {};
    for (const [name, label] of fields) {
      if (
        (isBreed
          ? ["name", "species"]
          : ["name", "price", "category", "quantity", "image"]
        ).includes(name) &&
        !String(draft[name]).trim()
      )
        invalid[name] = `${label} is required.`;
    }
    if (!isBreed) {
      if (!Number.isFinite(Number(draft.price)) || Number(draft.price) < 0)
        invalid.price = "Enter a price of zero or more.";
      if (
        !Number.isFinite(Number(draft.quantity)) ||
        Number(draft.quantity) < 0
      )
        invalid.quantity = "Enter a quantity of zero or more.";
      if (draft.image && !/^(https?:\/\/|\/static\/)/i.test(draft.image))
        invalid.image = "Use an HTTP(S) URL or a /static/ image path.";
      if (Boolean(draft.marketplace_name) !== Boolean(draft.marketplace_url))
        invalid.marketplace_url = "Enter both a marketplace name and URL.";
      if (draft.marketplace_url && !/^https?:\/\//i.test(draft.marketplace_url))
        invalid.marketplace_url = "Use an HTTP(S) marketplace URL.";
    }
    if (
      file &&
      (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024)
    )
      invalid.image = "Choose a JPEG, PNG or WebP image under 5 MB.";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      requestAnimationFrame(() =>
        document.getElementById(`za-${Object.keys(invalid)[0]}`)?.focus(),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      let body;
      if (isBreed) {
        body = new FormData();
        Object.entries(draft).forEach(([k, v]) => body.append(k, v));
        if (file) body.append("image", file);
      } else {
        const { marketplace_name, marketplace_url, ...product } = draft;
        body = {
          ...product,
          price: Number(draft.price),
          quantity: Number(draft.quantity),
          marketplaces: marketplace_url
            ? [{ name: marketplace_name, url: marketplace_url }]
            : [],
        };
      }
      await api(isBreed ? "/api/breeds" : "/api/product/add", {
        method: "POST",
        body,
      });
      reset();
      setNotice(`${isBreed ? "Breed" : "Product"} added successfully.`);
      resource.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(
        isBreed
          ? `/api/breeds/${encodeURIComponent(deleting._id)}`
          : `/api/products/delete/${encodeURIComponent(deleting._id)}`,
        { method: "DELETE" },
      );
      setNotice(`${deleting.name} deleted.`);
      setDeleting(null);
      resource.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="za-page-heading">
        <div>
          <p className="za-eyebrow">Archive</p>
          <h1>{isBreed ? "Archived breeds" : "Archived products"}</h1>
          <p>
            These records belong to the previous catalog. Changes here do not
            update the website.
            <br />
            <a
              className="za-text-btn"
              href={
                isBreed ? "/admin/archive" : "/admin/archive?library=breeds"
              }
            >
              View archived {isBreed ? "products" : "breeds"} →
            </a>
          </p>
        </div>
        <button
          className="za-btn"
          onClick={() => {
            reset();
            setEditing(true);
          }}
        >
          <Icon name="plus" size={17} />
          Add {noun}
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
            placeholder={`Search ${kind}`}
          />
          <span className="za-muted">
            {filtered.length} {kind}
          </span>
        </div>
        <ResourceState
          resource={resource}
          empty={!filtered.length}
          emptyText={
            query ? `No matching ${kind}` : `Your ${noun} library starts here`
          }
        >
          <div className="za-catalog-grid">
            {filtered.slice((page - 1) * 10, page * 10).map((item) => (
              <article className="za-catalog-card" key={item._id}>
                <div className="za-catalog-image">
                  {item.image &&
                  /^(https?:\/\/|\/?static\/|images\/)/i.test(item.image) ? (
                    <img
                      src={
                        /^https?:|^\//i.test(item.image)
                          ? item.image
                          : `/static/${item.image}`
                      }
                      alt={item.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.visibility = "hidden";
                      }}
                    />
                  ) : (
                    <Icon name={isBreed ? "paw" : "box"} size={48} />
                  )}
                  <span className="za-category">
                    {item.species || item.category || "Uncategorized"}
                  </span>
                </div>
                <div className="za-catalog-info">
                  <p className="za-eyebrow">
                    {isBreed ? item.purpose : item.brand || item.type}
                  </p>
                  <h3>{item.name}</h3>
                  <p className="za-muted">
                    {isBreed
                      ? item.lifespan
                      : `${item.quantity || ""} ${item.unit || ""}`}
                  </p>
                  {isBreed ? (
                    <p className="za-description">{item.about}</p>
                  ) : (
                    <strong className="za-price">
                      {new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: "INR",
                      }).format(Number(item.price) || 0)}
                    </strong>
                  )}
                  <button
                    className="za-text-btn za-danger-text"
                    onClick={() => {
                      setDeleting(item);
                      setError("");
                    }}
                  >
                    Delete {noun}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={filtered.length} />
        </ResourceState>
      </section>
      {editing && !discard && (
        <Modal title={`Add ${noun}`} onClose={close} busy={busy}>
          <form noValidate onSubmit={save}>
            <div className="za-modal-body">
              <p className="za-muted">
                Add a record to the archive. All fields are required unless
                marked optional.
              </p>
              <div className="za-form-grid">
                {fields.map(([name, label]) => (
                  <Field
                    key={name}
                    name={name}
                    label={label}
                    error={errors[name]}
                  >
                    {name === "about" ? (
                      <textarea
                        style={{ resize: "none" }}
                        rows={5}
                        maxLength={5000}
                        id={`za-${name}`}
                        name={name}
                        value={draft[name]}
                        onChange={update}
                        aria-invalid={Boolean(errors[name])}
                        aria-describedby={`za-${name}-error`}
                      />
                    ) : (
                      <input
                        id={`za-${name}`}
                        name={name}
                        value={draft[name]}
                        onChange={update}
                        type={
                          ["price", "quantity"].includes(name)
                            ? "number"
                            : "text"
                        }
                        step="any"
                        aria-invalid={Boolean(errors[name])}
                        aria-describedby={`za-${name}-error`}
                        maxLength={
                          name === "image" || name === "marketplace_url"
                            ? 2000
                            : 200
                        }
                      />
                    )}
                  </Field>
                ))}
                {isBreed && (
                  <Field
                    name="image"
                    label="Breed image (optional)"
                    error={errors.image}
                  >
                    <input
                      id="za-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setFile(e.target.files[0] || null)}
                      aria-describedby="za-image-error"
                    />
                    <small>JPEG, PNG or WebP · Up to 5 MB</small>
                  </Field>
                )}
              </div>
              <p className="za-error-text" role="alert">
                {error}
              </p>
            </div>
            <div className="za-modal-actions">
              <button
                className="za-btn za-secondary"
                type="button"
                onClick={close}
                disabled={busy}
              >
                Cancel
              </button>
              <button className="za-btn" disabled={busy}>
                {busy ? "Saving…" : `Add ${noun}`}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {discard && (
        <Modal
          title="Discard unsaved changes?"
          onClose={() => setDiscard(false)}
        >
          <div className="za-modal-body">
            <p>Your new {noun} has not been saved.</p>
          </div>
          <div className="za-modal-actions">
            <button
              className="za-btn za-secondary"
              onClick={() => setDiscard(false)}
            >
              Keep editing
            </button>
            <button className="za-btn za-danger" onClick={reset}>
              Discard changes
            </button>
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal
          title={`Delete ${noun}?`}
          onClose={() => setDeleting(null)}
          busy={busy}
        >
          <div className="za-modal-body">
            <p>
              <strong>{deleting.name}</strong> will be permanently removed from
              the archive. This cannot be undone.
            </p>
            <p className="za-error-text" role="alert">
              {error}
            </p>
          </div>
          <div className="za-modal-actions">
            <button
              className="za-btn za-secondary"
              disabled={busy}
              onClick={() => setDeleting(null)}
            >
              Keep {noun}
            </button>
            <button
              className="za-btn za-danger"
              disabled={busy}
              onClick={remove}
            >
              {busy ? "Deleting…" : `Delete ${noun}`}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
