import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-routing-machine";
import "leaflet-routing-machine/dist/leaflet-routing-machine.css";
import clinics from "../data/clinics.json";
export default function Locator() {
  const container = useRef(),
    map = useRef(),
    userMarker = useRef(),
    userPoint = useRef(),
    route = useRef();
  const [message, setMessage] = useState("");
  function directions(clinic) {
    if (!userPoint.current) {
      setMessage(
        "We need your location for directions. Click Use My Location first.",
      );
      locate();
      return;
    }
    if (route.current) map.current.removeControl(route.current);
    route.current = L.Routing.control({
      router: L.Routing.osrmv1({
        serviceUrl: "https://router.project-osrm.org/route/v1",
      }),
      waypoints: [
        L.latLng(...userPoint.current),
        L.latLng(clinic.lat, clinic.lng),
      ],
      lineOptions: { styles: [{ color: "#bb6a7f", weight: 6, opacity: 0.8 }] },
      routeWhileDragging: false,
      addWaypoints: false,
      createMarker: () => null,
    })
      .on("routingerror", () =>
        setMessage("Directions are temporarily unavailable. Please try again."),
      )
      .addTo(map.current);
    map.current.closePopup();
  }
  useEffect(() => {
    const instance = L.map(container.current, { minZoom: 10 }).setView(
      [11.0168, 76.9558],
      12,
    );
    map.current = instance;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | ZenTail CBE',
      maxZoom: 19,
    }).addTo(instance);
    const icon = L.divIcon({
      html: "🐾",
      className: "custom-paw-marker purple",
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -30],
    });
    clinics.forEach((c) => {
      const popup = document.createElement("div");
      popup.className = "clinic-map-popup";
      const title = document.createElement("div");
      title.className = "clinic-map-title";
      title.textContent = `🐾 ${c.name}`;
      const address = document.createElement("div");
      address.className = "clinic-map-address";
      address.textContent = `📍 ${c.address}, Coimbatore, Tamil Nadu`;
      const button = document.createElement("button");
      button.textContent = "🗺️ Get Directions";
      button.onclick = () => directions(c);
      popup.append(title, address, button);
      L.marker([c.lat, c.lng], { icon }).addTo(instance).bindPopup(popup);
    });
    instance.fitBounds(
      clinics.map((c) => [c.lat, c.lng]),
      { padding: [20, 20] },
    );
    return () => {
      instance.remove();
      map.current = null;
      route.current = null;
    };
  }, []);
  function locate() {
    if (!navigator.geolocation) {
      setMessage("Your browser does not support location access.");
      return;
    }
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!map.current) return;
        const point = [position.coords.latitude, position.coords.longitude];
        userPoint.current = point;
        userMarker.current?.remove();
        userMarker.current = L.marker(point, {
          icon: L.divIcon({
            className: "user-location-marker",
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          }),
        })
          .addTo(map.current)
          .bindPopup("You are here")
          .openPopup();
        map.current.setView(point, 14);
        setMessage("Your location is shown on the map.");
      },
      () =>
        setMessage(
          "Unable to access your location. You can still browse clinics on the map.",
        ),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  return (
    <main>
      <br />
      <br />
      <div className="map-header">
        <h2 style={{ margin: 0, fontFamily: "Nunito, sans-serif" }}>
          Veterinary Clinics Near You
        </h2>
        <button id="locateBtn" onClick={locate}>
          <i className="fa-solid fa-location-crosshairs" /> Use My Location
        </button>
      </div>
      {message && (
        <p role="status" style={{ textAlign: "center" }}>
          {message}
        </p>
      )}
      <div
        id="map"
        ref={container}
        style={{ width: "95%", margin: "0 auto", height: 600, zIndex: 0 }}
        aria-label="Map of Coimbatore veterinary clinics"
      />
    </main>
  );
}
