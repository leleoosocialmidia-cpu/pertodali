import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LatLng } from "./coords";

export type RoadDistance = { meters: number; seconds: number; source: "openrouteservice" };

export const roadDistanceAvailable = () => Boolean(process.env.OPENROUTESERVICE_API_KEY);

const round = (n: number) => Math.round(n * 1e4) / 1e4;

// Distância real por estrada (carro). null quando a integração não tem chave configurada.
export async function roadDistance(from: LatLng, to: LatLng): Promise<RoadDistance | null> {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY;
  if (!apiKey) return null;

  const key = { from_lat: round(from.lat), from_lng: round(from.lng), to_lat: round(to.lat), to_lng: round(to.lng) };
  const db = createAdminClient();
  const { data: cached } = await db.from("road_distance_cache").select("meters, seconds").match(key).maybeSingle();
  if (cached) return { ...cached, source: "openrouteservice" };

  const res = await fetch("https://api.openrouteservice.org/v2/directions/driving-car", {
    method: "POST",
    headers: { Authorization: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ coordinates: [[key.from_lng, key.from_lat], [key.to_lng, key.to_lat]] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`openrouteservice ${res.status}`);
  const data = (await res.json()) as { routes?: { summary: { distance: number; duration: number } }[] };
  const summary = data.routes?.[0]?.summary;
  if (!summary) throw new Error("openrouteservice sem rota");

  const result = { meters: Math.round(summary.distance), seconds: Math.round(summary.duration) };
  await db.from("road_distance_cache").upsert({ ...key, ...result, provider: "openrouteservice" });
  return { ...result, source: "openrouteservice" };
}
