import { useEffect, useRef, useState } from "react";
import {
  CircleDot,
  Droplets,
  HandHeart,
  Pause,
  Play,
  Rotate3D,
} from "lucide-react";
import "./playroom.css";

const actions = {
  toss: {
    label: "Toss ball",
    icon: CircleDot,
    message: "The ball rolled to the other side.",
  },
  pet: {
    label: "Pet pup",
    icon: HandHeart,
    message: "Your pup enjoyed the pats.",
  },
  water: { label: "Give water", icon: Droplets, message: "The bowl is full." },
};

export default function Playroom() {
  const canvas = useRef(null);
  const stage = useRef(null);
  const [state, setState] = useState("loading");
  const [paused, setPaused] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [message, setMessage] = useState("");
  function act(key) {
    stage.current?.play(key);
    setMessage(actions[key].message);
  }
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setPaused(reduce.matches);
    reduce.addEventListener("change", change);
    const target = canvas.current;
    let gone = false;
    function fallback() {
      stage.current?.destroy();
      stage.current = null;
      if (!gone) setState("fallback");
    }
    target.addEventListener("webglcontextlost", fallback);
    // Fetch the renderer only when the playroom is close to the viewport.
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || gone) return;
        observer.disconnect();
        try {
          const { buildStage } = await import("./stage");
          if (gone) return;
          stage.current = buildStage(target, reduce.matches, act);
          setState("ready");
        } catch {
          fallback();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(target);
    return () => {
      gone = true;
      target.removeEventListener("webglcontextlost", fallback);
      reduce.removeEventListener("change", change);
      observer.disconnect();
      stage.current?.destroy();
      stage.current = null;
    };
  }, []);
  useEffect(() => {
    stage.current?.setPaused(paused);
  }, [paused, state]);
  const interactive = state === "ready";
  return (
    <div className="zt-playroom" role="group" aria-label="Puppy playroom">
      <div className="zt-playroom-stage">
        <canvas
          ref={canvas}
          role="img"
          aria-label="3D corgi wearing a teal scarf. Use left and right arrows to rotate or Home to reset."
          tabIndex={interactive ? 0 : -1}
          aria-hidden={!interactive}
        />
        {!interactive && (
          <img
            className="zt-playroom-poster"
            src="/static/pets/friends.webp"
            alt="A corgi puppy, rabbit, kitten and budgie gathered together"
            loading="lazy"
          />
        )}
        {interactive && (
          <>
            <span className="zt-rotate">
              <Rotate3D aria-hidden="true" size={17} />
              Drag to rotate
            </span>
            <button
              type="button"
              className="zt-pause"
              aria-label={paused ? "Resume animation" : "Pause animation"}
              title={paused ? "Resume animation" : "Pause animation"}
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? (
                <Play size={17} aria-hidden="true" />
              ) : (
                <Pause size={17} aria-hidden="true" />
              )}
            </button>
          </>
        )}
      </div>
      {state === "fallback" && (
        <p className="zt-unavailable">
          The interactive garden needs WebGL 2. You can still explore the pet
          care guides.
        </p>
      )}
      {interactive && (
        <div className="zt-playroom-actions">
          {Object.entries(actions).map(([key, { label, icon: Icon }]) => (
            <button type="button" key={key} onClick={() => act(key)}>
              <Icon aria-hidden="true" size={18} />
              {label}
            </button>
          ))}
        </div>
      )}
      <span role="status" className="zt-playroom-status">
        {message}
      </span>
    </div>
  );
}
