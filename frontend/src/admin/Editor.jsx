import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  MapPin,
  PawPrint,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { api } from "../lib/api";
import {
  ConfirmAction,
  Modal,
  Search,
  Pager,
  ResourceState,
  useResource,
  useListState,
  useUnsavedChanges,
} from "./ui";

const species = {
  dog: "Dog",
  cat: "Cat",
  bird: "Bird",
  rabbit: "Rabbit",
  fish: "Fish",
  "small-mammal": "Small mammal",
  reptile: "Reptile",
  horse: "Horse",
};

const articleFields = ["name", "species", "summary", "body", "source", "image"];
const libraries = {
  guides: {
    title: "Care guides",
    noun: "guide",
    href: "/care",
    icon: BookOpen,
    fields: articleFields,
  },
  breeds: {
    title: "Breed library",
    noun: "breed",
    href: "/breeds",
    icon: PawPrint,
    fields: articleFields,
  },
  clinics: {
    title: "Clinics",
    noun: "clinic",
    href: "/vet-locator",
    icon: MapPin,
    fields: [
      "name",
      "city",
      "address",
      "phone",
      "booking",
      "lat",
      "lng",
      "summary",
      "source",
      "image",
    ],
  },
  products: {
    title: "Shop links",
    noun: "product",
    href: "/products",
    icon: ShoppingBag,
    fields: ["name", "species", "merchant", "url", "summary", "image"],
  },
};
const siteFields = [
  "brand",
  "notice",
  "image",
  "imageAlt",
  "headline",
  "accent",
  "intro",
  "about",
  "footer",
  "breedsTitle",
  "breedsIntro",
  "careTitle",
  "careIntro",
  "productsTitle",
  "productsIntro",
  "clinicsTitle",
  "clinicsIntro",
  "playTitle",
  "playIntro",
  "contactIntro",
  "phone",
  "email",
];
const schema = {
  imageAlt: { label: "Homepage image description", maxLength: 300 },
  contactIntro: { label: "Contact introduction", maxLength: 500, rows: 2 },
  ...Object.fromEntries(
    Object.entries({
      breeds: "Breed library",
      care: "Care guides",
      clinics: "Clinics",
      products: "Shop",
      play: "Playroom",
    }).flatMap(([key, name]) => [
      [key + "Title", { label: name + " heading", maxLength: 90 }],
      [
        key + "Intro",
        { label: name + " introduction", maxLength: 500, rows: 3 },
      ],
    ]),
  ),
  name: { label: "Name", maxLength: 200 },
  species: { label: "Species" },
  summary: { label: "Summary", rows: 3, maxLength: 1000 },
  body: { label: "Article", rows: 8, maxLength: 12000 },
  merchant: { label: "Merchant", maxLength: 150 },
  url: { label: "Product URL", type: "url" },
  source: { label: "Source URL", type: "url" },
  booking: { label: "Booking URL", type: "url", optional: true },
  image: {
    label: "Image",
    optional: true,
    placeholder: "HTTPS URL or /static/ path",
    maxLength: 2048,
  },
  city: { label: "City", maxLength: 100 },
  address: { label: "Address", rows: 2, maxLength: 500 },
  phone: { label: "Phone", maxLength: 40, type: "tel" },
  lat: {
    label: "Latitude",
    type: "number",
    min: -90,
    max: 90,
    step: "any",
    optional: true,
  },
  lng: {
    label: "Longitude",
    type: "number",
    min: -180,
    max: 180,
    step: "any",
    optional: true,
  },
  brand: { label: "Brand name", maxLength: 60 },
  headline: { label: "Headline", maxLength: 120 },
  accent: { label: "Highlight", maxLength: 100 },
  intro: { label: "Introduction", maxLength: 500, rows: 3 },
  about: { label: "About us", maxLength: 6000, rows: 6 },
  footer: { label: "Footer", maxLength: 500, rows: 2 },
  notice: { label: "Notice", maxLength: 300, optional: true },
  email: { label: "Email", type: "email", maxLength: 254, optional: true },
};

function Fields({ fields, draft, onChange, disabled }) {
  return (
    <div className="za-form-grid">
      {fields.map((name) => {
        const { label, optional, ...properties } = schema[name];
        const required =
          !optional && !(name === "phone" && fields === siteFields);
        const props = {
          name,
          required,
          disabled,
          value: draft[name] ?? "",
          onChange,
          id: "za-" + name,
          ...properties,
        };
        if (props.type === "url")
          Object.assign(props, {
            placeholder: "https://",
            pattern: "https://.+",
            maxLength: 2048,
          });
        return (
          <div className="za-field" key={name}>
            <label htmlFor={props.id}>
              {label}
              {required ? "" : " (optional)"}
            </label>
            {name === "species" ? (
              <select {...props}>
                <option value="" disabled>
                  Choose a pet
                </option>
                {Object.entries(species).map(([id, s]) => (
                  <option key={id} value={id}>
                    {s}
                  </option>
                ))}
              </select>
            ) : properties.rows ? (
              <textarea {...props} />
            ) : (
              <input {...props} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function useDraft(initial, path, method, onSaved) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = Object.keys(draft).some(
    (key) => String(draft[key] ?? "") !== String(initial[key] ?? ""),
  );
  useUnsavedChanges(dirty);
  function change({ target }) {
    setDraft({ ...draft, [target.name]: target.value });
    setError("");
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const { id, ...body } = draft;
      const result = await api(path, { method, body });
      const published = result.site || result.record;
      setDraft(published);
      onSaved(published);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return { draft, busy, dirty, change, save, error };
}

function SiteForm({ site }) {
  const [published, setPublished] = useState(site);
  const [notice, setNotice] = useState("");
  const form = useDraft(published, "/api/studio/site", "PUT", (saved) => {
    setPublished(saved);
    setNotice("Site changes published.");
  });
  return (
    <form onSubmit={form.save} className="za-site">
      <section className="za-panel">
        <Fields
          disabled={form.busy}
          fields={siteFields}
          draft={form.draft}
          onChange={(e) => {
            form.change(e);
            setNotice("");
          }}
        />
        <div className="za-save">
          <span className="za-error-text" role="alert">
            {form.error}
          </span>
          <span className="za-muted" role="status">
            {notice}
          </span>
          <button className="za-btn" disabled={!form.dirty || form.busy}>
            {form.busy ? "Publishing…" : "Publish changes"}
          </button>
        </div>
      </section>
      <aside>
        <p className="za-eyebrow">Homepage preview</p>
        <div className="za-preview">
          <strong>{form.draft.brand}</strong>
          <h2>
            {form.draft.headline} <em>{form.draft.accent}</em>
          </h2>
          <p>{form.draft.intro}</p>
          <img
            src={published.image || "/static/pets/friends.webp"}
            alt={published.imageAlt}
          />
        </div>
        <p className="za-muted">Changes go live when you publish.</p>
      </aside>
    </form>
  );
}

export function Site() {
  const resource = useResource("/api/studio");
  return (
    <>
      <header className="za-page-heading">
        <div>
          <p className="za-eyebrow">Website</p>
          <h1>Site editor</h1>
          <p>
            Manage the homepage, page introductions, about text and contact
            details.
          </p>
        </div>
      </header>
      <ResourceState resource={resource}>
        {resource.data && <SiteForm site={resource.data.site} />}
      </ResourceState>
    </>
  );
}

function EntryForm({ kind, entry, onClose, onSaved }) {
  const [discard, setDiscard] = useState(false);
  const { noun, fields } = libraries[kind];
  const editing = Boolean(entry.id);
  const path =
    "/api/studio/" + kind + (editing ? "/" + encodeURIComponent(entry.id) : "");
  const form = useDraft(entry, path, editing ? "PUT" : "POST", onSaved);
  function close() {
    if (form.dirty) setDiscard(true);
    else onClose();
  }
  if (discard)
    return (
      <ConfirmAction
        title="Discard changes?"
        action="Discard changes"
        onClose={() => setDiscard(false)}
        onConfirm={onClose}
      >
        Unsaved edits to this {noun} will be lost.
      </ConfirmAction>
    );
  return (
    <Modal
      title={(editing ? "Edit " : "Add ") + noun}
      onClose={close}
      busy={form.busy}
    >
      <form onSubmit={form.save}>
        <div className="za-modal-body">
          <p className="za-muted">
            {kind === "products"
              ? "Link directly to the retailer. Include your affiliate ID in the product URL if applicable."
              : kind === "clinics"
                ? "Use the clinic’s public contact details. Add both coordinates for distance sorting."
                : "Separate paragraphs with a blank line. Include a reliable source for readers."}
          </p>
          <Fields
            disabled={form.busy}
            fields={fields}
            draft={form.draft}
            onChange={form.change}
          />
          <p role="alert" className="za-error-text">
            {form.error}
          </p>
        </div>
        <div className="za-modal-actions">
          <button
            type="button"
            disabled={form.busy}
            className="za-btn za-secondary"
            onClick={close}
          >
            Cancel
          </button>
          <button className="za-btn" disabled={form.busy || !form.dirty}>
            {form.busy
              ? "Saving…"
              : editing
                ? "Save changes"
                : "Publish " + noun}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Directory({ kind }) {
  const { title, noun, href, icon: Icon } = libraries[kind];
  const { query, setQuery, page, setPage, filter, setFilter } = useListState();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");
  const resource = useResource("/api/studio");
  const entries = resource.data?.[kind] || [];
  const groups =
    kind === "clinics"
      ? Object.fromEntries(
          [...new Set(entries.map((entry) => entry.city))]
            .sort()
            .map((city) => [city, city]),
        )
      : species;
  const filtered = entries.filter(
    (item) =>
      (filter === "all" || filter === (item.species || item.city)) &&
      [
        item.name,
        item.merchant,
        item.address,
        item.city,
        item.summary,
        species[item.species],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function saved(item) {
    setNotice(item.name + " published.");
    setEditing(null);
    resource.reload();
  }
  async function remove() {
    await api("/api/studio/" + kind + "/" + encodeURIComponent(deleting.id), {
      method: "DELETE",
    });
    setNotice(deleting.name + " deleted.");
    resource.reload();
  }
  return (
    <>
      <header className="za-page-heading">
        <div>
          <p className="za-eyebrow">Website</p>
          <h1>{title}</h1>
        </div>
        <div className="za-row">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="za-btn za-secondary"
          >
            View page <ArrowUpRight size={16} />
          </a>
          <button className="za-btn" onClick={() => setEditing({})}>
            <Plus size={17} /> Add {noun}
          </button>
        </div>
      </header>
      <p role="status" className="za-notice">
        {notice}
      </p>
      <section className="za-panel">
        <div className="za-toolbar">
          <Search
            value={query}
            onChange={setQuery}
            placeholder={"Search " + kind}
          />
          <label className="za-filter">
            {kind === "clinics" ? "City" : "Species"}
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">
                {kind === "clinics" ? "All cities" : "All pets"}
              </option>
              {Object.entries(groups).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ResourceState
          resource={resource}
          empty={!filtered.length}
          emptyText={
            entries.length
              ? "No matches. Try a different search or filter."
              : "No " + kind + " published yet."
          }
        >
          {filtered.slice((page - 1) * 10, page * 10).map((item) => (
            <article className="za-item" key={item.id}>
              <span className="za-pet-mark">
                <Icon size={22} aria-hidden />
              </span>
              <div>
                <p className="za-tag">
                  {item.city || species[item.species]}
                  {item.merchant && " · " + item.merchant}
                </p>
                <h3>{item.name}</h3>
                <p className="za-muted">{item.summary}</p>
              </div>
              <div className="za-row">
                <button
                  className="za-btn za-secondary"
                  onClick={() => setEditing(item)}
                >
                  <Pencil size={15} /> Edit
                </button>
                <button
                  className="za-icon-btn za-danger-text"
                  aria-label="Delete"
                  title="Delete"
                  onClick={() => setDeleting(item)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
          <Pager page={page} setPage={setPage} total={filtered.length} />
        </ResourceState>
      </section>
      {editing && (
        <EntryForm
          kind={kind}
          entry={editing}
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      )}
      {deleting && (
        <ConfirmAction
          title={"Delete " + noun + "?"}
          action={"Delete " + noun}
          onClose={() => setDeleting(null)}
          onConfirm={remove}
        >
          <strong>{deleting.name}</strong> will be permanently removed from the
          public website.
        </ConfirmAction>
      )}
    </>
  );
}
