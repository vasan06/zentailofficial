import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fredoka";
import "./styles/site.css";
import "./styles/pages.css";
import { useEffect } from "react";
import { Header, Footer, navigation } from "./components/Shell";
import { Resource } from "./components/Common";
import PublicAnalytics from "./components/PublicAnalytics";
import Home, { Play } from "./pages/Home";
import Library from "./pages/Library";
import Locator from "./pages/Locator";
import Auth from "./pages/Auth";
import Booking from "./pages/Booking";
import Account from "./pages/Account";
import { About, Contact, Privacy } from "./pages/Info";
import { useResource } from "./lib/useResource";

const paths = {
  "/home": "/",
  "/account": "My pets",
  "/play": "Playroom",
  "/login": "Log in",
  "/create-account": "Sign up",
  "/book-slot": "Request a visit",
  "/privacy": "Privacy",
  "/contact": "Contact",
};
const url = location.pathname;
const path =
  url === "/home"
    ? "/"
    : url.startsWith("/appointment-success/")
      ? "/account"
      : url.startsWith("/product-detail/")
        ? "/products"
        : url;

function Page({ content, user }) {
  const { clinics, site } = content;
  switch (path) {
    case "/":
      return <Home content={content} />;
    case "/play":
      return <Play site={site} />;
    case "/about":
      return <About site={site} />;
    case "/privacy":
      return <Privacy site={site} />;
    case "/contact":
      return <Contact site={site} user={user} />;
    case "/vet-locator":
      return <Locator clinics={clinics} site={site} />;
    case "/book-slot":
      return user ? (
        <Booking clinics={clinics} user={user} zone={content.timezone} />
      ) : (
        <Auth />
      );
    case "/account":
      return user ? (
        <Account user={user} clinics={clinics} zone={content.timezone} />
      ) : (
        <Auth />
      );
    case "/login":
    case "/create-account":
      return <Auth signup={path === "/create-account"} />;
    case "/products":
    case "/care":
    case "/breeds":
      return <Library kind={path.slice(1)} content={content} />;
    default:
      return <a href="/">Return home</a>;
  }
}

export default function PublicApp() {
  const studio = useResource("/api/studio"),
    session = useResource("/api/session-user");
  const content = studio.data,
    user = session.data?.user;
  useEffect(() => {
    if (content)
      document.title =
        (path === "/"
          ? "Pet care & nearby vets"
          : navigation[path] || paths[path]) +
        " · " +
        content.site.brand;
    function restore(event) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [content]);
  if (!content || !session.data)
    return (
      <div className="splash">
        <img src="/static/pets/mark.svg" alt="ZenTail" width="54" />
        <Resource state={!content ? studio : session} />
      </div>
    );
  return (
    <>
      <PublicAnalytics />
      <Header site={content.site} path={path} user={user} />
      <main id="main" tabIndex="-1">
        <Page content={content} user={user} />
      </main>
      <Footer site={content.site} />
    </>
  );
}
