"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { circlePolygon, type LatLng } from "@/modules/geo/coords";

export type MapPoint = LatLng & { id: string; name: string; kind: "accommodation" | "attraction"; photo_url?: string | null };

type Props = {
  center: LatLng | null;
  radiusKm: number;
  points: MapPoint[];
  onPick: (point: LatLng) => void;
};

// O bundler não emite o worker do MapLibre; o postinstall copia o arquivo para public/vendor.
maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

const BRAZIL: [number, number] = [-51.9, -14.2];
const STYLE = "https://tiles.openfreemap.org/styles/liberty";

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
        properties: { name: p.name, kind: p.kind, photo: p.photo_url ?? "" },
        geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
      })),
    },
  };
}

export default function MapView({ center, radiusKm, points, onPick }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const latest = useRef({ center, radiusKm, points });
  latest.current = { center, radiusKm, points };

  useEffect(() => {
    const m = new maplibregl.Map({ container: container.current!, style: STYLE, center: BRAZIL, zoom: 3.3 });
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));

    m.on("load", () => {
      const d = data(latest.current.center, latest.current.radiusKm, latest.current.points);
      m.addSource("radius", { type: "geojson", data: d.radius });
      m.addSource("points", { type: "geojson", data: d.points });
      m.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#165335", "fill-opacity": 0.08 } });
      m.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#165335", "line-width": 2 } });
      m.addLayer({
        id: "points",
        type: "circle",
        source: "points",
        paint: {
          "circle-radius": 6,
          "circle-color": ["match", ["get", "kind"], "accommodation", "#165335", "#b45309"],
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
        },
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
    m.on("mouseleave", "points", () => (m.getCanvas().style.cursor = ""));

    return () => m.remove();
  }, []);

  function sync(m: maplibregl.Map) {
    const { center, radiusKm, points } = latest.current;
    const d = data(center, radiusKm, points);
    (m.getSource("radius") as GeoJSONSource | undefined)?.setData(d.radius);
    (m.getSource("points") as GeoJSONSource | undefined)?.setData(d.points);
    marker.current?.remove();
    marker.current = null;
    if (center) {
      marker.current = new maplibregl.Marker({ color: "#1c1a17" }).setLngLat([center.lng, center.lat]).addTo(m);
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
    <div
      ref={container}
      role="application"
      aria-label="Mapa. Clique para escolher o ponto de referência da busca."
      className="h-full min-h-80 w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800"
    />
  );
}
