/**
 * Determines the tile URL based on environment configuration.
 *
 * If NEXT_PUBLIC_OFFLINE_TILES is "true", uses the local tileserver-gl instance.
 * Otherwise, falls back to the public tile URL (default: OpenStreetMap).
 */

const DEFAULT_FALLBACK_TILES =
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function getTileUrl(): string {
  const offlineTiles = process.env.NEXT_PUBLIC_OFFLINE_TILES;
  const tilesUrl = process.env.NEXT_PUBLIC_TILES_URL || "http://localhost:8080";
  const fallbackTiles =
    process.env.NEXT_PUBLIC_FALLBACK_TILES || DEFAULT_FALLBACK_TILES;

  if (offlineTiles === "true") {
    // tileserver-gl serves raster tiles at /styles/{style}/{z}/{x}/{y}.png
    // Adjust the path based on your tileserver-gl config
    return `${tilesUrl}/styles/basic-preview/{z}/{x}/{y}.png`;
  }

  return fallbackTiles;
}

export function getTileAttribution(): string {
  const offlineTiles = process.env.NEXT_PUBLIC_OFFLINE_TILES;

  if (offlineTiles === "true") {
    return "&copy; Local Tile Server";
  }

  return '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
}
