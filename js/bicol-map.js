/* =========================================================
   BICOL ROUTE MAP: reception venue -> Legazpi  (Leaflet)
   Load order on the page: leaflet.js, travel-map.js, then this file.
   The START pin follows the reception pin in travel-map.js (PLACES),
   so you only ever edit the reception coordinates in one place.
   >>> EDIT HERE <<< */
const ROUTE = {
  fromName: "Iriga City", // TODO: the name shown on the start pin (your reception venue)
  to: { name: "Legazpi City", lat: 13.1391, lng: 123.7438 }, // approximate center of Legazpi
  time: "~ 1 – 1.5 hrs", // TODO: confirm the travel time
};

(function () {
  // start = the reception pin from travel-map.js (falls back to Iriga City)
  const reception =
    typeof PLACES !== "undefined" && PLACES.find((p) => p.id === "reception");
  const from = reception || { lat: 13.4217, lng: 123.4119 };
  const to = ROUTE.to;

  // "Get Directions" opens the real road route in Google Maps
  const directions =
    "https://www.google.com/maps/dir/?api=1&origin=" +
    from.lat +
    "," +
    from.lng +
    "&destination=" +
    to.lat +
    "," +
    to.lng +
    "&travelmode=driving";
  document
    .querySelectorAll("[data-route-link]")
    .forEach((a) => (a.href = directions));

  const mapEl = document.getElementById("route-map");
  if (!mapEl) return;

  if (typeof L === "undefined") {
    mapEl.classList.add("map_failed");
    mapEl.textContent =
      "The map could not load. Please use the Get Directions button.";
    return;
  }

  const map = L.map(mapEl, { scrollWheelZoom: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  const css = getComputedStyle(document.documentElement);
  const navy = css.getPropertyValue("--color-secondary").trim() || "#0d1f39";
  const cream = css.getPropertyValue("--color-primary").trim() || "#faf8f3";
  const pin = L.divIcon({
    className: "map_pin",
    iconSize: [32, 42],
    iconAnchor: [16, 41],
    tooltipAnchor: [0, -38],
    html:
      '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true">' +
      '<path d="M16 1C8 1 2 7.2 2 15c0 10.5 14 26 14 26s14-15.5 14-26C30 7.2 24 1 16 1z" fill="' +
      navy +
      '" stroke="' +
      cream +
      '" stroke-width="2"/>' +
      '<circle cx="16" cy="15" r="5.5" fill="' +
      cream +
      '"/></svg>',
  });

  [
    { name: ROUTE.fromName, lat: from.lat, lng: from.lng },
    { name: to.name, lat: to.lat, lng: to.lng },
  ].forEach((p) => {
    L.marker([p.lat, p.lng], { icon: pin, title: p.name, alt: p.name })
      .addTo(map)
      .bindTooltip(p.name, {
        permanent: true,
        direction: "top",
        className: "route_label",
      });
  });

  // a dashed line between the two (a straight line, "Get Directions" shows the real road)
  L.polyline(
    [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    {
      color: navy,
      weight: 3,
      dashArray: "8 10",
      opacity: 0.9,
    },
  ).addTo(map);

  // the travel-time badge, a bit nearer the start so it never touches the city labels
  const at = 0.4;
  L.marker(
    [from.lat + (to.lat - from.lat) * at, from.lng + (to.lng - from.lng) * at],
    {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: "route_badge",
        iconSize: [0, 0],
        html: '<span class="route_badge_text">' + ROUTE.time + "</span>",
      }),
    },
  ).addTo(map);

  map.fitBounds(
    L.latLngBounds([
      [from.lat, from.lng],
      [to.lat, to.lng],
    ]),
    {
      paddingTopLeft: [70, 90], // extra room on top for the city labels
      paddingBottomRight: [70, 50],
      maxZoom: 11,
    },
  );
  window.addEventListener("load", () => map.invalidateSize());

  // the map never steals the page's scrolling
  map.on("click", () => map.scrollWheelZoom.enable());
  map.on("mouseout", () => map.scrollWheelZoom.disable());
  if (window.matchMedia("(pointer: coarse)").matches) {
    map.dragging.disable();
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "map_toggle";
    const setMovable = (on) => {
      on ? map.dragging.enable() : map.dragging.disable();
      toggle.textContent = on ? "Lock the map" : "Move the map";
      toggle.setAttribute("aria-pressed", String(on));
    };
    toggle.addEventListener("click", () =>
      setMovable(toggle.getAttribute("aria-pressed") !== "true"),
    );
    setMovable(false);
    mapEl.parentElement.appendChild(toggle);
  }
})();
