/* =========================================================
   TRAVEL GUIDE MAP  (Leaflet + OpenStreetMap, free, no key)
   =========================================================
   >>> EDIT YOUR PLACES HERE <<<
   To get exact numbers: open Google Maps, right-click the exact spot,
   then click the two numbers at the top of the menu to copy them
   (first number = lat, second = lng).
   To add a pin: copy one whole { ... }, line, paste it, change the values.
   The ids "ceremony" and "reception" are also used by the buttons on the page. */
const PLACES = [
  // TODO: replace every lat/lng below, these are only approximate placeholders
  { id: "ceremony", name: "Wedding Ceremony", note: "2:00 PM", lat: 13.4222, lng: 123.4125 },
  { id: "reception", name: "Reception & Beach Resort", note: "6:00 PM", lat: 13.53, lng: 123.28 },
  { id: "airport", name: "Airport (Legazpi)", note: "Closest airport", lat: 13.111, lng: 123.717 },
  { id: "bus", name: "Iriga Bus Terminal", note: "Bus drop-off", lat: 13.419, lng: 123.41 },
];

(function () {
  // a Google Maps link pinned on one place
  const googleLink = (p) =>
    "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lng;

  // 1) every link with data-map-link="ceremony" (or "reception"...) opens Google Maps on that pin
  document.querySelectorAll("[data-map-link]").forEach((a) => {
    const p = PLACES.find((x) => x.id === a.dataset.mapLink);
    if (p) a.href = googleLink(p);
  });

  // 2) the interactive map
  const mapEl = document.getElementById("travel-map");
  if (!mapEl) return;

  if (typeof L === "undefined") {
    mapEl.classList.add("map_failed");
    mapEl.textContent = "The map could not load. Please use the buttons below.";
    return;
  }

  const map = L.map(mapEl, { scrollWheelZoom: false });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  // navy pins in your site colors
  const css = getComputedStyle(document.documentElement);
  const navy = css.getPropertyValue("--color-secondary").trim() || "#0d1f39";
  const cream = css.getPropertyValue("--color-primary").trim() || "#faf8f3";
  const pin = L.divIcon({
    className: "map_pin",
    iconSize: [32, 42],
    iconAnchor: [16, 41],
    popupAnchor: [0, -36],
    html:
      '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true">' +
      '<path d="M16 1C8 1 2 7.2 2 15c0 10.5 14 26 14 26s14-15.5 14-26C30 7.2 24 1 16 1z" fill="' + navy + '" stroke="' + cream + '" stroke-width="2"/>' +
      '<circle cx="16" cy="15" r="5.5" fill="' + cream + '"/></svg>',
  });

  function popupFor(p) {
    const box = document.createElement("div");
    box.className = "map_popup";
    const name = document.createElement("strong");
    name.className = "map_popup_name";
    name.textContent = p.name;
    box.append(name);
    if (p.note) {
      const note = document.createElement("span");
      note.className = "map_popup_note";
      note.textContent = p.note;
      box.append(note);
    }
    const link = document.createElement("a");
    link.className = "map_popup_link";
    link.href = googleLink(p);
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open in Google Maps";
    box.append(link);
    return box;
  }

  // pins that sit close together overlap when zoomed out (zoom in to separate them):
  // the wedding pins stay on top, and any pin rises to the front when you hover it
  const onTop = { ceremony: 1000, reception: 900 };
  PLACES.forEach((p) => {
    L.marker([p.lat, p.lng], {
      icon: pin,
      title: p.name,
      alt: p.name,
      zIndexOffset: onTop[p.id] || 0,
      riseOnHover: true,
    })
      .addTo(map)
      .bindPopup(popupFor(p));
  });

  // show every pin
  map.fitBounds(L.latLngBounds(PLACES.map((p) => [p.lat, p.lng])), {
    padding: [48, 48],
    maxZoom: 14,
  });
  window.addEventListener("load", () => map.invalidateSize());

  // so the map never steals the page's scrolling:
  // mouse: the wheel zooms the map only after you click it
  map.on("click", () => map.scrollWheelZoom.enable());
  map.on("mouseout", () => map.scrollWheelZoom.disable());

  // phone: one finger scrolls the page, until you tap "Move the map"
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
    toggle.addEventListener("click", () => setMovable(toggle.getAttribute("aria-pressed") !== "true"));
    setMovable(false);
    mapEl.parentElement.appendChild(toggle);
  }
})();
