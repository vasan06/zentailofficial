import React, { Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
const Admin = lazy(() => import("./admin/AdminApp"));
const Public = lazy(() => import("./PublicApp"));
const admin =
  location.pathname.startsWith("/admin") ||
  location.pathname === "/add-product";
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Suspense fallback={<p role="status">Loading ZenTail…</p>}>
      {admin ? <Admin /> : <Public />}
    </Suspense>
  </React.StrictMode>,
);
