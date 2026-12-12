"use client";
// Globo 3D che diventa mappa piatta zoomando (MapLibre GL, proiezione "globe").
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { WISH_COLOR, catColor } from "@/lib/categories";
import { greatCircle } from "@/lib/geo";
import { routeColor } from "@/lib/routes";
import { useSettings } from "@/lib/settings";

const STYLE = "https://tiles.openfreemap.org/styles/dark";
const STYLE_LIGHT = "https://tiles.openfreemap.org/styles/positron"; // mappa piatta col tema chiaro
// tema D: il globo scuro diventa blu (oceano) con terre azzurre
function skyGlobe(map) {
  for (const l of map.getStyle()?.layers || []) {
    try {
      if (l.type === "background") map.setPaintProperty(l.id, "background-color", "#5B7FAE");
      else if (l.type === "fill" && /water|ocean/.test(l.id)) map.setPaintProperty(l.id, "fill-color", "#2E4F7C");
      else if (l.type === "line" && /water/.test(l.id)) map.setPaintProperty(l.id, "line-color", "#2E4F7C");
      else if (l.type === "fill" && /land|park|wood|grass|residential/.test(l.id)) map.setPaintProperty(l.id, "fill-opacity", 0.15);
      else if (l.type === "symbol" && l.layout?.["text-field"]) { map.setPaintProperty(l.id, "text-color", "#EAF2FF"); map.setPaintProperty(l.id, "text-halo-color", "rgba(36, 63, 102, .55)"); }
    } catch {}
  }
}
const EMPTY = { type: "FeatureCollection", features: [] };

function placesGeoJSON(points) {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { id: p.id, color: p.wish ? "#0E1726" : p.color || catColor(p.category) || "#F4F1E8", wish: p.wish ? 1 : 0 },
    })),
  };
}

function routesGeoJSON(routes) {
  return {
    type: "FeatureCollection",
    features: routes.map((r) => ({ type: "Feature", geometry: { type: "LineString", coordinates: greatCircle(r[0], r[1]) }, properties: { color: r.color || "#7AA7FF" } })),
  };
}

// Percorsi (trekking, moto, auto, bici): linee colorate per tipo
function tracksGeoJSON(tracks) {
  return {
    type: "FeatureCollection",
    features: tracks
      .filter((r) => r.points?.length > 1)
      .map((r) => ({ type: "Feature", geometry: { type: "LineString", coordinates: r.points.map((p) => [p[0], p[1]]) }, properties: { id: r.id || "", color: r.color || routeColor(r.type) } })),
  };
}

const MapView = forwardRef(function MapView(
  { points = [], countries = null, routes = [], tracks = [], waypoints = [], me = null, onSelectTrack, initial = { center: [12, 42], zoom: 1.6 }, padding = null, autoRotate = false, onSelect, onPick, pickMarker, onMove, ariaLabel, flat = false, minZoom = 0 },
  ref
) {
  const { theme } = useSettings();
  const sky = theme === "sky";
  const el = useRef(null);
  const mapRef = useRef(null);
  const libRef = useRef(null);
  const markerRef = useRef(null);
  const meRef = useRef(null);
  const ready = useRef(false);
  const latest = useRef({});
  latest.current = { points, countries, routes, tracks, waypoints, onSelect, onSelectTrack, onPick, onMove, autoRotate };

  useImperativeHandle(ref, () => ({
    flyTo: (opts) => mapRef.current?.flyTo({ essential: true, speed: 1.4, ...opts }),
    zoomIn: () => mapRef.current?.zoomIn(),
    zoomOut: () => mapRef.current?.zoomOut(),
    getMap: () => mapRef.current,
    fitBounds: (b, opts) => mapRef.current?.fitBounds(b, { padding: 40, maxZoom: 15, duration: 800, ...opts }),
  }));

  const applyData = () => {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    const { points, countries, routes, tracks, waypoints } = latest.current;
    map.getSource("places")?.setData(placesGeoJSON(points));
    map.getSource("countries")?.setData(countries || EMPTY);
    map.getSource("routes")?.setData(routesGeoJSON(routes));
    map.getSource("tracks")?.setData(tracksGeoJSON(tracks));
    map.getSource("waypoints")?.setData({
      type: "FeatureCollection",
      features: waypoints.map((w, i) => ({ type: "Feature", geometry: { type: "Point", coordinates: [w.lng, w.lat] }, properties: { n: String(i + 1) } })),
    });
  };

  useEffect(() => {
    let cancelled = false;
    let spinning = latest.current.autoRotate;
    (async () => {
      const mod = await import("maplibre-gl");
      const maplibregl = mod.Map ? mod : mod.default;
      maplibregl.setWorkerUrl(new URL("/maplibre/maplibre-gl-worker.mjs", location.origin).href);
      if (cancelled || !el.current) return;
      libRef.current = maplibregl;
      const map = new maplibregl.Map({
        container: el.current,
        style: sky && flat ? STYLE_LIGHT : STYLE,
        // initial.bounds: inquadra tutti i luoghi; altrimenti centro e zoom
        ...(initial.bounds ? { bounds: initial.bounds, fitBoundsOptions: { padding: 70, maxZoom: 12 } } : { center: initial.center, zoom: initial.zoom }),
        attributionControl: false,
        minZoom, // la Mappa "pratica" non scende mai al mondo intero
        maxPitch: 60,
      });
      if (padding) map.setPadding(padding);
      mapRef.current = map;
      // crediti: a destra sul globo, a sinistra sulla mappa piatta (a destra ci sono i pulsanti)
      map.addControl(new maplibregl.AttributionControl({ compact: true }), flat ? "bottom-left" : "bottom-right");
      // crediti della mappa (licenza ODbL di OpenStreetMap): visibili per esteso all'apertura;
      // sugli schermi stretti si richiudono nella "i" dopo qualche secondo (si riaprono toccandola)
      map.once("load", () => {
        const attrib = el.current?.querySelector(".maplibregl-ctrl-attrib");
        if (!attrib) return;
        attrib.classList.add("maplibregl-compact-show");
        if (window.innerWidth < 640) setTimeout(() => attrib.classList.remove("maplibregl-compact-show"), 6000);
      });
      const overlay = el.current.parentElement?.querySelector(".map-overlay-bottom");
      if (overlay && "ResizeObserver" in window) {
        const ro = new ResizeObserver(() => el.current?.style.setProperty("--ov-b", overlay.offsetHeight + "px"));
        ro.observe(overlay);
        map.once("remove", () => ro.disconnect());
      }
      if (process.env.NODE_ENV !== "production") window.__map = map;
      map.on("error", (e) => console.warn("[map]", e.error?.message || e));

      map.on("style.load", () => {
        // flat: carta piatta (Mappa); altrimenti il globo della home
        if (flat) { map.setProjection({ type: "mercator" }); return; }
        if (sky) skyGlobe(map);
        map.setProjection({ type: "globe" });
        try {
          map.setSky({ "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] });
        } catch {}
      });

      map.on("load", () => {
        map.addSource("countries", { type: "geojson", data: EMPTY });
        map.addLayer({ id: "countries-fill", type: "fill", source: "countries", paint: { "fill-color": ["coalesce", ["get", "color"], "#F2A65A"], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 1, ["case", ["==", ["get", "kind"], "crossed"], 0.26, 0.38], 5, ["case", ["==", ["get", "kind"], "crossed"], 0.12, 0.15], 8, 0] } });
        map.addLayer({ id: "countries-line", type: "line", source: "countries", paint: { "line-color": ["coalesce", ["get", "color"], "#F2A65A"], "line-width": 1, "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 9, 0] } });

        map.addSource("routes", { type: "geojson", data: EMPTY });
        map.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": ["get", "color"], "line-width": 1.6, "line-dasharray": [2, 2] } });

        map.addSource("tracks", { type: "geojson", data: EMPTY });
        map.addLayer({ id: "tracks-casing", type: "line", source: "tracks", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#0B1320", "line-width": ["interpolate", ["linear"], ["zoom"], 2, 2.5, 12, 7], "line-opacity": 0.8 } });
        map.addLayer({ id: "tracks", type: "line", source: "tracks", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": ["get", "color"], "line-width": ["interpolate", ["linear"], ["zoom"], 2, 1.5, 12, 4.5] } });

        map.addSource("waypoints", { type: "geojson", data: EMPTY });
        map.addLayer({ id: "waypoints", type: "circle", source: "waypoints", paint: { "circle-color": "#F4F1E8", "circle-radius": 12, "circle-stroke-color": "#0B1320", "circle-stroke-width": 2 } });
        map.addLayer({ id: "waypoints-n", type: "symbol", source: "waypoints", layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#0B1320" } });

        map.addSource("places", { type: "geojson", data: EMPTY, cluster: true, clusterRadius: 44, clusterMaxZoom: 13 });
        map.addLayer({
          id: "clusters", type: "circle", source: "places", filter: ["has", "point_count"],
          paint: { "circle-color": "#15233A", "circle-stroke-color": "#F2A65A", "circle-stroke-width": 2, "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 50, 24] },
        });
        map.addLayer({
          id: "cluster-count", type: "symbol", source: "places", filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true },
          paint: { "text-color": "#F4F1E8" },
        });
        map.addLayer({
          id: "points", type: "circle", source: "places", filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": ["get", "color"],
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 5, 10, 8, 15, 11],
            "circle-stroke-color": ["case", ["==", ["get", "wish"], 1], WISH_COLOR, "#0E1726"],
            "circle-stroke-width": ["case", ["==", ["get", "wish"], 1], 2.5, 2],
          },
        });
        ready.current = true;
        applyData();
      });

      map.on("click", "clusters", async (e) => {
        const f = e.features[0];
        const zoom = await map.getSource("places").getClusterExpansionZoom(f.properties.cluster_id);
        map.easeTo({ center: f.geometry.coordinates, zoom });
      });
      map.on("click", "points", (e) => {
        if (latest.current.onPick) return;
        const f = e.features[0];
        latest.current.onSelect?.(f.properties.id);
        map.flyTo({ center: f.geometry.coordinates, zoom: Math.max(map.getZoom(), 12), essential: true });
      });
      map.on("click", "tracks", (e) => {
        if (latest.current.onPick || !latest.current.onSelectTrack) return;
        const id = e.features[0]?.properties?.id;
        if (id) latest.current.onSelectTrack(id);
      });
      for (const layer of ["clusters", "points", "tracks"]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
      map.on("click", (e) => latest.current.onPick?.({ lng: e.lngLat.lng, lat: e.lngLat.lat }));
      // la pagina riceve subito la zona visibile (non solo dopo il primo spostamento)
      map.once("load", () => latest.current.onMove?.({ center: map.getCenter(), zoom: map.getZoom(), bounds: map.getBounds() }));
      map.on("moveend", () => {
        latest.current.onMove?.({ center: map.getCenter(), zoom: map.getZoom(), bounds: map.getBounds() });
        if (spinning) spin();
      });

      // Rotazione lenta finché non si tocca lo schermo
      const stop = () => { spinning = false; };
      map.on("mousedown", stop);
      map.on("touchstart", stop);
      map.on("wheel", stop);
      function spin() {
        if (!spinning || map.getZoom() > 3) return;
        const c = map.getCenter();
        c.lng -= 6;
        map.easeTo({ center: c, duration: 1000, easing: (n) => n });
      }
      if (spinning) map.once("idle", spin);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sky]); // cambiando tema la mappa si ricrea con i colori giusti

  useEffect(applyData, [points, countries, routes, tracks, waypoints]);

  // Segnaposto della modalità "scegli sulla mappa"
  useEffect(() => {
    const lib = libRef.current;
    const map = mapRef.current;
    if (!pickMarker) { markerRef.current?.remove(); markerRef.current = null; return; }
    const set = () => {
      const lib2 = libRef.current;
      if (!lib2 || !mapRef.current) return;
      if (!markerRef.current) markerRef.current = new lib2.Marker({ color: "#F2A65A" });
      markerRef.current.setLngLat([pickMarker.lng, pickMarker.lat]).addTo(mapRef.current);
    };
    if (lib && map) set();
    else { const id = setInterval(() => { if (libRef.current && mapRef.current) { clearInterval(id); set(); } }, 200); return () => clearInterval(id); }
  }, [pickMarker]);

  // Puntino blu della posizione attuale ("Sono qui")
  useEffect(() => {
    if (!me) { meRef.current?.remove(); meRef.current = null; return; }
    const set = () => {
      const lib = libRef.current;
      if (!lib || !mapRef.current) return false;
      if (!meRef.current) {
        const dot = document.createElement("div");
        dot.className = "me-dot";
        dot.setAttribute("aria-hidden", "true");
        meRef.current = new lib.Marker({ element: dot });
      }
      meRef.current.setLngLat([me.lng, me.lat]).addTo(mapRef.current);
      return true;
    };
    if (!set()) { const id = setInterval(() => { if (set()) clearInterval(id); }, 200); return () => clearInterval(id); }
  }, [me]);

  return <div ref={el} className="map-canvas" role="application" aria-label={ariaLabel} />;
});

export default MapView;
