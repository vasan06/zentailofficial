import { useState } from "react";
import { ArrowRight, ArrowUpRight, ExternalLink } from "lucide-react";
import { groups, matches } from "../lib/pets";
import {
  Dialog,
  Empty,
  PageIntro,
  Paragraphs,
  Pet,
  SearchBox,
} from "../components/Common";

const searchPrompts = {
  breeds: "Search breeds and species",
  care: "Search care guides",
  products: "Search products or shops",
};

// These are illustration coordinates, not record positions. Renamed or newly
// published entries fall back to the pet group unless an editor adds an image.
const portraits = [
  "Golden Retriever",
  "Rajapalayam",
  "Beagle",
  "Labrador Retriever",
  "Whippet",
  "Maine Coon",
  "Siamese",
  "British Shorthair",
  "Ragdoll",
  "Dutch",
  "Mini Rex",
  "Himalayan",
  "Havana",
  "Budgerigar",
  "Cockatiel",
  "Zebra Finch",
  "Guppy",
  "Neon Tetra",
  "Fancy Goldfish",
  "Guinea Pig",
  "Syrian Hamster",
  "Mongolian Gerbil",
  "Leopard Gecko",
  "Crested Gecko",
  "Central Bearded Dragon",
  "Marwari",
  "Shetland Pony",
  "Arabian",
];

const supplies = [
  "HUFT Twist & Play",
  "Trixie Baena scratching post",
  "JW Insight food and water cup",
  "Oxbow Western Timothy Hay",
  "Aquarium fish net",
  "Selective Naturals Forest Sticks",
  "Repti Zoo terrarium monitor",
  "Fouganza schooling halter",
];

function Illustration({ item, kind }) {
  const products = kind === "products";
  const names = products ? supplies : kind === "breeds" ? portraits : [];
  const index = item.image ? -1 : names.indexOf(item.name);
  return (
    <div
      className="illustration"
      style={{
        backgroundColor: index < 0 ? groups[item.species][2] : "#fff0d6",
      }}
    >
      {index >= 0 ? (
        <div
          className="atlas"
          style={{
            backgroundImage: products
              ? "url(/static/pets/supplies.webp)"
              : "url(/static/pets/library-" +
                (index < 16 ? "a" : "b") +
                ".webp)",
            backgroundSize: products ? "400% 200%" : "400% 400%",
            backgroundPosition:
              ((index % 4) * 100) / 3 +
              "% " +
              (Math.floor((index % 16) / 4) * 100) / (products ? 1 : 3) +
              "%",
          }}
        />
      ) : (
        <Pet species={item.species} image={item.image} />
      )}
    </div>
  );
}

export default function Library({ kind, content }) {
  const all = content[kind === "care" ? "guides" : kind];
  const title = content.site[kind + "Title"],
    description = content.site[kind + "Intro"],
    placeholder = searchPrompts[kind];
  const params = new URLSearchParams(location.search);
  const [filter, setFilter] = useState(
    Object.hasOwn(groups, params.get("pet")) ? params.get("pet") : "",
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(
    all.find((row) => row.id === params.get("read")),
  );
  const items = all.filter(
    (row) => (!filter || filter === row.species) && matches(row, query),
  );
  const shopping = kind === "products";
  const related = kind === "care" ? "breeds" : "care";
  function change(pet, selection) {
    setFilter(pet);
    setSelected(selection);
    const p = new URLSearchParams();
    if (pet) p.set("pet", pet);
    if (selection) p.set("read", selection.id);
    history.replaceState(null, "", location.pathname + (p.size ? "?" + p : ""));
  }
  return (
    <section className="wrap page">
      <PageIntro title={title}>
        {description}
        {shopping &&
          " We may earn a commission from affiliate links. Images are illustrative. Check the seller’s page for photos, prices and availability."}
      </PageIntro>
      <div className="tools">
        <SearchBox value={query} set={setQuery} label={placeholder} />
        {filter && (
          <a className="text" href={"/" + related + "?pet=" + filter}>
            {groups[filter][1]} {related === "care" ? "care" : "profiles"}{" "}
            <ArrowRight size={17} />
          </a>
        )}
      </div>
      <div className="filters" aria-label="Filter by pet">
        {[
          ["", "All pets"],
          ...Object.entries(groups).map(([key, [name]]) => [key, name]),
        ].map(([key, name]) => (
          <button
            type="button"
            key={key}
            aria-pressed={key === filter}
            onClick={() => change(key)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="catalog">
        {items.map((row) => (
          <article key={row.id} className="entry">
            <Illustration item={row} kind={kind} />
            <div className="details">
              <span className="kicker">
                {groups[row.species][1]}
                {shopping ? " · " + row.merchant : ""}
              </span>
              <h2>{row.name}</h2>
              <p>{row.summary}</p>
              {shopping ? (
                <a
                  className="text"
                  href={row.url}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                >
                  Visit {row.merchant} <ArrowUpRight size={18} />
                </a>
              ) : (
                <button className="text" onClick={() => change(filter, row)}>
                  {kind === "care" ? "Read guide" : "Read profile"}
                  <ArrowRight size={17} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!items.length && (
        <Empty
          reset={() => {
            setQuery("");
            change("");
          }}
        >
          No matches. Try another pet or search term.
        </Empty>
      )}
      {selected && !shopping && (
        <Dialog title={selected.name} close={() => change(filter)}>
          <Illustration item={selected} kind={kind} />
          <h2>{selected.name}</h2>
          <Paragraphs body={selected.body} />
          <a
            href={selected.source}
            target="_blank"
            rel="noopener noreferrer"
            className="source"
          >
            Read the source <ExternalLink size={15} />
          </a>
          <div className="actions">
            <a
              className="btn"
              href={"/" + related + "?pet=" + selected.species}
            >
              {groups[selected.species][1]}{" "}
              {related === "care" ? "care" : "profiles"}
              <ArrowRight size={17} />
            </a>
            <a href="/vet-locator" className="text">
              Find a clinic
            </a>
          </div>
        </Dialog>
      )}
    </section>
  );
}
