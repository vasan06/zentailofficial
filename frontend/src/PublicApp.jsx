import PublicAnalytics from "./components/PublicAnalytics";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/nunito/500.css";
import "@fontsource/nunito/700.css";
import "@fontsource/micro-5/400.css";
import Header from "./components/Header";
import Doodles from "./components/Doodles";
import Footer from "./components/Footer";
import Assistant from "./components/Assistant";
import Home from "./pages/Home";
import About from "./pages/About";
import Privacy from "./pages/Privacy";
import Auth from "./pages/Auth";
import Products, { ProductDetail } from "./pages/Products";
import Breeds from "./pages/Breeds";
import Booking, { AppointmentDetail } from "./pages/Booking";
import Locator from "./pages/Locator";
import "./styles/locator.css";
import "./styles/public.css";
const path = location.pathname.replace(/\/$/, "") || "/";
if (path === "/privacy") import("./styles/privacy.css");
else {
  import("../../static/css/styles.css");
  if (path === "/home") import("./styles/base.css");
}
try {
  document.body.classList.toggle(
    "night-mode",
    localStorage.getItem("zentail-theme") === "night",
  );
} catch {}
export default function PublicApp() {
  if (path === "/privacy") return <Privacy />;
  if (path === "/" || path === "/create-account")
    return <Auth signup={path === "/create-account"} />;
  let page =
    path === "/home" ? (
      <Home />
    ) : path === "/products" ? (
      <Products />
    ) : path === "/breeds" ? (
      <Breeds />
    ) : path === "/about" ? (
      <About />
    ) : path === "/privacy" ? (
      <Privacy />
    ) : path === "/book-slot" ? (
      <Booking />
    ) : path === "/vet-locator" ? (
      <Locator />
    ) : path.startsWith("/product-detail/") ? (
      <ProductDetail id={path.split("/")[2]} />
    ) : path.startsWith("/appointment-success/") ? (
      <AppointmentDetail id={path.split("/")[2]} />
    ) : (
      <main>
        <h1>Page not found</h1>
        <a href="/home">Return home</a>
      </main>
    );
  return (
    <>
      <PublicAnalytics />
      <Doodles />
      <Header />
      {page}
      <Footer />
      <Assistant />
    </>
  );
}
