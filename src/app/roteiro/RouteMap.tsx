"use client";

import dynamic from "next/dynamic";
import type { LatLng } from "@/modules/geo/coords";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />,
});

export function RouteMap({ start, points }: { start: LatLng; points: (LatLng & { id: string; name: string })[] }) {
  const farthestKm = Math.max(2, ...points.map((p) => Math.hypot(p.lat - start.lat, p.lng - start.lng) * 111));
  return <MapView center={start} radiusKm={farthestKm * 1.1} points={points.map((p) => ({ ...p, kind: "attraction" }))} onPick={() => {}} />;
}
