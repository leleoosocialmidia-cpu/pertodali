"use client";

import dynamic from "next/dynamic";
import type { PlaceKind } from "@/modules/geo/map-kinds";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />,
});

// Mapa estático de um único lugar (página individual).
export function PlaceMap({ id, name, lat, lng, kind }: { id: string; name: string; lat: number; lng: number; kind: PlaceKind }) {
  return <MapView center={{ lat, lng }} radiusKm={0.4} points={[{ id, name, lat, lng, kind }]} single onPick={() => {}} />;
}
