"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { circlePolygon, type LatLng } from "@/modules/geo/coords";
import { MARKERS, type PlaceKind } from "@/modules/geo/map-kinds";

export type MapPoint = LatLng & { id: string; name: string; kind: PlaceKind; photo_url?: string | null };

type Props = {
  center: LatLng | null;
  radiusKm: number;
  points: MapPoint[];
  onPick: (point: LatLng) => void;
  legend?: boolean;
  // Página de um lugar: a marca do tipo, maior, faz o papel do pino.
  single?: boolean;
  // P4. Lista e mapa ligados: o mapa avisa o ponto sob o mouse e recebe em `highlight` a função que destaca um ponto.
  onHover?: (id: string | null) => void;
  highlight?: { current: ((id: string | null) => void) | null };
};

// O bundler não emite o worker do MapLibre; o postinstall copia o arquivo para public/vendor.
maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

const BRAZIL: [number, number] = [-51.9, -14.2];
const STYLE = "https://tiles.openfreemap.org/styles/liberty";

// A camada "circle" do MapLibre não faz losango: as marcas viram imagens (4x, nítidas mesmo ampliadas).
function markerImage({ color, shape }: (typeof MARKERS)[PlaceKind]) {
  const c = document.createElement("canvas");
  c.width = c.height = 72;
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  g.beginPath();
  if (shape === "circle") g.arc(18, 18, 12, 0, Math.PI * 2);
  else {
    g.moveTo(18, 3);
    g.lineTo(33, 18);
    g.lineTo(18, 33);
    g.lineTo(3, 18);
    g.closePath();
  }
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = 3;
  g.stroke();
  return g.getImageData(0, 0, 72, 72);
}

function Mark({ kind }: { kind: PlaceKind }) {
  const { color, shape } = MARKERS[kind];
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      {shape === "circle" ? <circle cx="6" cy="6" r="5" fill={color} stroke="#fff" /> : <path d="M6 .5 11.5 6 6 11.5 .5 6Z" fill={color} stroke="#fff" />}
    </svg>
  );
}

function data(center: LatLng | null, radiusKm: number, points: MapPoint[]) {
  return {
    radius: {
      type: "FeatureCollection" as const,
      features: center
        ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [circlePolygon(center, radiusKm)] } }]
        : [],
    },
    points: {
      type: "FeatureCollection" as const,
      features: points.map((p) => ({
        type: "Feature" as const,
        properties: { id: p.id, name: p.name, kind: p.kind, photo: p.photo_url ?? "" },
        geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
      })),
    },
  };
}

export default function MapView({ center, radiusKm, points, onPick, legend, single, onHover, highlight }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;
  const latest = useRef({ center, radiusKm, points, single });
  latest.current = { center, radiusKm, points, single };

  useEffect(() => {
    const m = new maplibregl.Map({ container: container.current!, style: STYLE, center: BRAZIL, zoom: 3.3 });
    map.current = m;
    // Ponto destacado agora (lista ↔ mapa).
    let lit: string | null = null;
    function light(id: string | null) {
      if (id === lit || !m.getSource("points")) return;
      if (lit !== null) m.setFeatureState({ source: "points", id: lit }, { hover: false });
      lit = id;
      if (id !== null) m.setFeatureState({ source: "points", id }, { hover: true });
    }
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));

    m.on("load", () => {
      const d = data(latest.current.center, latest.current.radiusKm, latest.current.points);
      m.addSource("radius", { type: "geojson", data: d.radius });
      m.addSource("points", { type: "geojson", data: d.points, promoteId: "id" });
      m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#165335", "fill-opacity": 0.08 } });
      m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#165335", "line-width": 2 } });
      // Prefixo "pd-": o estilo do OpenFreeMap já tem ícones com nomes como "attraction".
      for (const kind of Object.keys(MARKERS) as PlaceKind[]) {
        if (!m.hasImage(`pd-${kind}`)) m.addImage(`pd-${kind}`, markerImage(MARKERS[kind]), { pixelRatio: 4 });
      }
      // Halo sob a marca, aceso pelo feature-state (sem redesenhar os dados).
      m.addLayer({
        id: "points-halo",
        type: "circle",
        source: "points",
        paint: {
          "circle-radius": 13,
          "circle-color": "#1c1a17",
          "circle-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.18, 0],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#1c1a17",
          "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.7, 0],
        },
      });
      if (highlight) highlight.current = light;
      m.addLayer({
        id: "points",
        type: "symbol",
        source: "points",
        layout: { "icon-image": ["concat", "pd-", ["get", "kind"]], "icon-size": latest.current.single ? 1.6 : 1, "icon-allow-overlap": true, "icon-ignore-placement": true },
      });
      sync(m);
    });

    m.on("click", "points", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      // Montado com DOM (nunca HTML) porque nome e URL vêm das fontes externas.
      const box = document.createElement("div");
      box.style.maxWidth = "200px";
      if (f.properties.photo) {
        const img = document.createElement("img");
        img.src = String(f.properties.photo);
        img.alt = "";
        img.style.cssText = "width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:4px;margin-bottom:4px";
        box.append(img);
      }
      box.append(String(f.properties.name));
      new maplibregl.Popup({ closeButton: false }).setLngLat(e.lngLat).setDOMContent(box).addTo(m);
    });
    m.on("click", (e) => {
      if (m.getLayer("points") && m.queryRenderedFeatures(e.point, { layers: ["points"] }).length) return;
      onPickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });
    m.on("mouseenter", "points", () => (m.getCanvas().style.cursor = "pointer"));
    m.on("mouseleave", "points", () => {
      m.getCanvas().style.cursor = "";
      if (lit !== null) onHoverRef.current?.(null);
      light(null);
    });
    // Do mapa para a lista só com mouse: no toque não há hover, e o gesto é do arrastar/zoom do mapa.
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      m.on("mousemove", "points", (e) => {
        const id = e.features?.[0]?.id;
        if (id === undefined || String(id) === lit) return;
        light(String(id));
        onHoverRef.current?.(String(id));
      });
    }

    return () => {
      if (highlight) highlight.current = null;
      m.remove();
    };
    // highlight é um useRef do Explorer (estável): o mapa não é recriado.
  }, [highlight]);

  function sync(m: maplibregl.Map) {
    const { center, radiusKm, points, single } = latest.current;
    const d = data(center, radiusKm, points);
    (m.getSource("radius") as GeoJSONSource | undefined)?.setData(d.radius);
    (m.getSource("points") as GeoJSONSource | undefined)?.setData(d.points);
    marker.current?.remove();
    marker.current = null;
    if (center) {
      if (!single) marker.current = new maplibregl.Marker({ color: "#1c1a17" }).setLngLat([center.lng, center.lat]).addTo(m);
      const ring = circlePolygon(center, radiusKm, 16);
      const lngs = ring.map((p) => p[0]);
      const lats = ring.map((p) => p[1]);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 24, duration: 600 });
    }
  }

  useEffect(() => {
    const m = map.current;
    if (m?.isStyleLoaded()) sync(m);
  }, [center, radiusKm, points]);

  return (
    // No mapa de um lugar a caixa da página define a altura; o mínimo empurraria a atribuição do OSM para fora.
    <div className={`relative h-full w-full ${single ? "" : "min-h-80"}`}>
      <div
        ref={container}
        role="application"
        aria-label="Mapa. Clique para escolher o ponto de referência da busca."
        className={`h-full w-full ${single ? "" : "min-h-80"} overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800`}
      />
      {legend && (
        <ul aria-label="Legenda do mapa" className="pointer-events-none absolute top-2 left-2 flex flex-col gap-0.5 rounded-md bg-white/90 px-2 py-1 text-xs text-zinc-800 shadow-sm dark:bg-zinc-900/90 dark:text-zinc-200">
          {(Object.keys(MARKERS) as PlaceKind[]).map((k) => (
            <li key={k} className="flex items-center gap-1.5"><Mark kind={k} /> {MARKERS[k].label}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
