/**
 * PinLayer - Helper module for adding asset pin markers to a MapLibre map.
 *
 * This module is integrated into Map.tsx but exported here as a standalone
 * helper for reuse or testing purposes.
 */

import maplibregl from "maplibre-gl";
import type { Asset } from "@/pages/index";

// ============================================================
// Constants
// ============================================================

export const RISK_COLORS: Record<string, string> = {
  High: "#E53935",
  Medium: "#FB8C00",
  Low: "#43A047",
};

export const RISK_SIZES: Record<string, number> = {
  High: 16,
  Medium: 12,
  Low: 8,
};

// ============================================================
// Helpers
// ============================================================

/**
 * Creates a circular DOM element for use as a MapLibre marker.
 */
export function createPinElement(
  riskLevel: string,
  onClick?: () => void
): HTMLDivElement {
  const color = RISK_COLORS[riskLevel] || RISK_COLORS.Low;
  const size = RISK_SIZES[riskLevel] || RISK_SIZES.Low;

  const el = document.createElement("div");
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "50%";
  el.style.backgroundColor = color;
  el.style.border = "2px solid #fff";
  el.style.boxShadow = "0 1px 4px rgba(0,0,0,0.3)";
  el.style.cursor = "pointer";
  el.style.transition = "transform 0.15s ease";

  el.addEventListener("mouseenter", () => {
    el.style.transform = "scale(1.3)";
  });
  el.addEventListener("mouseleave", () => {
    el.style.transform = "scale(1)";
  });

  if (onClick) {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick();
    });
  }

  return el;
}

/**
 * Adds pin markers for all assets to the given map.
 * Returns an array of Marker instances for later removal.
 */
export function addPinMarkers(
  map: maplibregl.Map,
  assets: Asset[],
  onAssetClick: (assetId: string) => void
): maplibregl.Marker[] {
  const markers: maplibregl.Marker[] = [];

  assets.forEach((asset) => {
    const el = createPinElement(asset.risk_level, () =>
      onAssetClick(asset.id)
    );

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([asset.lon, asset.lat])
      .addTo(map);

    markers.push(marker);
  });

  return markers;
}

/**
 * Removes all markers from the map.
 */
export function removePinMarkers(markers: maplibregl.Marker[]): void {
  markers.forEach((marker) => marker.remove());
}
