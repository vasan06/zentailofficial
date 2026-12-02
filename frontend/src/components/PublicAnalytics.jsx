import { useEffect } from "react";
import { api } from "../lib/api";
const pages = new Set([
  "/home",
  "/products",
  "/breeds",
  "/vet-locator",
  "/book-slot",
  "/about",
  "/privacy",
]);
export default function PublicAnalytics() {
  useEffect(() => {
    const page = pages.has(location.pathname) ? location.pathname : null;
    if (!page) return;
    const track = (event) => {
      const target = event.target.closest("a,button");
      if (!target) return;
      let label;
      const href = target.getAttribute("href");
      if (pages.has(href)) label = `Navigate ${href}`;
      else if (target.id === "themeToggle") label = "Toggle theme";
      else if (target.id === "locateBtn") label = "Use my location";
      else if (target.classList.contains("confetti-btn"))
        label = "Toggle assistant";
      if (label)
        api("/track-event", {
          method: "POST",
          keepalive: true,
          body: { event_type: "click", label, page },
        }).catch(() => {});
    };
    document.addEventListener("click", track);
    return () => document.removeEventListener("click", track);
  }, []);
  return null;
}
