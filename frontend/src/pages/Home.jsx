import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  PawPrint,
  Play as PlayIcon,
} from "lucide-react";
import { useRef } from "react";
import { Pet } from "../components/Common";
import { groups } from "../lib/pets";
import Playroom from "../play/Playroom";
import "./home.css";

function Family({ site }) {
  const root = useRef();
  function drift(e) {
    if (
      e.pointerType === "touch" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const box = root.current.getBoundingClientRect();
    root.current.style.setProperty(
      "--x",
      (e.clientX - box.x) / box.width - 0.5,
    );
    root.current.style.setProperty(
      "--y",
      (e.clientY - box.y) / box.height - 0.5,
    );
  }
  return (
    <div
      className="family"
      ref={root}
      onPointerMove={drift}
      onPointerLeave={() => root.current.removeAttribute("style")}
    >
      <div className="sun" aria-hidden="true" />
      <div className="shadow" aria-hidden="true" />
      <svg
        className="flourish"
        viewBox="0 0 700 486"
        fill="none"
        strokeLinecap="round"
        aria-hidden
      >
        <path
          d="M40 208c57-12 85-47 65-58-21-13-44 39 44 36"
          stroke="#399c88"
          strokeWidth="3.6"
          strokeDasharray="7 10"
        />
        <path
          d="M509 58l11-21m4 34 21-10m-14 27 15 1"
          stroke="#ef7547"
          strokeWidth="6"
        />
        <path
          d="M94 258q-22-8-28-28m21 48-34 1"
          stroke="#ffae37"
          strokeWidth="6"
        />
        <path
          d="M585 118q-3 26-23 28 21 0 24 26 3-24 24-28-23-4-25-26"
          fill="#feb037"
        />
        <path
          d="M208 54q-1 13-12 15 11 1 13 15 1-13 13-15-13-2-14-15"
          fill="#49a792"
        />
      </svg>
      <img
        className="friends"
        alt={site.imageAlt}
        fetchPriority="high"
        src={site.image || "/static/pets/friends.webp"}
        onError={(e) => {
          if (e.target.getAttribute("src") !== "/static/pets/friends.webp")
            e.target.src = "/static/pets/friends.webp";
        }}
        width="1536"
        height="1024"
      />
      <svg className="love" viewBox="0 0 74 70" aria-hidden>
        <defs>
          <radialGradient id="heart-shade" cx=".38" cy=".29" r=".73">
            <stop stopColor="#ffa482" />
            <stop offset=".62" stopColor="#ff6643" />
            <stop offset="1" stopColor="#d94529" />
          </radialGradient>
        </defs>
        <path
          d="M36 65C23 58 3 40 3 23 3 3 25-2 36 15 49-2 71 4 71 24 71 39 52 57 36 65"
          fill="url(#heart-shade)"
        />
        <path
          d="M12 22q1-7 7-8"
          stroke="#ffd5b9"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      <svg className="twig" viewBox="0 0 110 64" aria-hidden>
        <defs>
          <linearGradient id="bone" x1=".4" y1="0" x2=".45" y2="1">
            <stop stopColor="#fffcf3" />
            <stop offset=".52" stopColor="#ffeed6" />
            <stop offset="1" stopColor="#e6a86a" />
          </linearGradient>
        </defs>
        <path
          d="M31 17C28-9-8 5 7 31c-15 22 16 40 25 13l45 1c9 27 40 8 25-14 16-25-19-40-25-14Z"
          stroke="#f7dbb5"
          strokeWidth="2"
          fill="url(#bone)"
        />
      </svg>
      <a className="play-tag" href="#playroom">
        <span>
          <PlayIcon size={13} fill="currentColor" />
        </span>{" "}
        Play in 3D
      </a>
    </div>
  );
}

function Hero({ site }) {
  return (
    <section className="mast">
      <div className="wrap hero">
        <div className="pitch">
          <h1>
            {site.headline}{" "}
            <span>
              {site.accent}
              <svg
                viewBox="0 0 380 30"
                width="380"
                height="30"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path d="M5 23Q152-6 371 21Q224-19 5 16Z" fill="#ffb847" />
                <path
                  d="M10 25Q132 3 269 12"
                  fill="none"
                  stroke="#ffb847"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p>{site.intro}</p>
          <div className="actions">
            <a className="btn" href="/vet-locator">
              <MapPin size={20} />
              Find a clinic
            </a>
            <a className="btn secondary" href="/breeds">
              Explore breeds <ArrowRight size={19} />
            </a>
          </div>
        </div>
        <Family site={site} />
      </div>
      <svg
        className="wave"
        viewBox="0 0 1440 65"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          fill="currentColor"
          d="M0 24Q149 -5 349 26T771 29T1188 26T1440 13V65H0Z"
        />
      </svg>
    </section>
  );
}

export function Play({ site, embedded = false }) {
  const Title = embedded ? "h2" : "h1";
  return (
    <section className="wrap play" id="playroom">
      <div>
        <p className="kicker">
          <PawPrint size={16} /> Puppy playroom
        </p>
        <Title>{site.playTitle}</Title>
        <p>{site.playIntro}</p>
        <a className="text" href="/care?pet=dog">
          Explore dog care <ArrowRight size={18} />
        </a>
      </div>
      <Playroom />
    </section>
  );
}

export default function Home({ content }) {
  return (
    <>
      <Hero site={content.site} />
      <section className="wrap explore">
        <div className="section-top">
          <h2>Explore by pet</h2>
          <a className="text" href="/breeds">
            View all breeds <ArrowRight size={18} />
          </a>
        </div>
        <div className="pet-row">
          {Object.entries(groups).map(([id, [label, , color]]) => (
            <a key={id} href={"/breeds?pet=" + id}>
              <span className="portrait" style={{ backgroundColor: color }}>
                <Pet species={id} />
              </span>
              {label}
            </a>
          ))}
        </div>
      </section>
      <Play embedded site={content.site} />
      {content.guides.length > 0 && (
        <section className="wrap journal">
          <div className="section-top">
            <h2>Everyday care</h2>
            <a href="/care" className="text">
              All guides <ArrowRight size={18} />
            </a>
          </div>
          <div className="stories">
            {content.guides.slice(0, 3).map((item) => (
              <a
                key={item.id}
                href={"/care?read=" + item.id}
                style={{ backgroundColor: groups[item.species][2] }}
              >
                <small>{groups[item.species][1]} care</small>
                <h3>{item.name}</h3>
                <ArrowUpRight size={23} />
                <Pet species={item.species} image={item.image} />
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
