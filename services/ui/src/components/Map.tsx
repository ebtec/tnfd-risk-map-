import { useRef, useEffect, useCallback } from "react";
import maplibregl from "maplibre-gl";
import { getTileUrl, getTileAttribution } from "@/utils/tileUrl";
import type { Asset, GeoJSONFeatureCollection } from "@/pages/index";

// ============================================================
// Constants
// ============================================================

const TOKYO_CENTER: [number, number] = [139.75, 35.68];
const DEFAULT_ZOOM = 10;

const RISK_COLORS: Record<string, string> = {
  High: "#E53935",
  Medium: "#FB8C00",
  Low: "#43A047",
};

const RISK_SIZES: Record<string, number> = {
  High: 16,
  Medium: 12,
  Low: 8,
};

// ============================================================
// Props
// ============================================================

interface MapViewProps {
  assets: Asset[];
  selectedAssetId: string | null;
  onAssetClick: (assetId: string) => void;
  onPopupClose: () => void;
  layerData: Record<string, GeoJSONFeatureCollection>;
  layerColors: Record<string, string>;
}

// ============================================================
// Component
// ============================================================

export default function MapView({
  assets,
  selectedAssetId,
  onAssetClick,
  onPopupClose,
  layerData,
  layerColors,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const layerIdsRef = useRef<Set<string>>(new Set());
  const sourceIdsRef = useRef<Set<string>>(new Set());

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const tileUrl = getTileUrl();
    const attribution = getTileAttribution();

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          "raster-tiles": {
            type: "raster",
            tiles: [tileUrl],
            tileSize: 256,
            attribution: attribution,
          },
        },
        layers: [
          {
            id: "base-tiles",
            type: "raster",
            source: "raster-tiles",
            minzoom: 0,
            maxzoom: 19,
          },
        ],
      },
      center: TOKYO_CENTER,
      zoom: DEFAULT_ZOOM,
    });

    map.addControl(new maplibregl.NavigationControl(), "bottom-right");

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // ============================================================
  // Render markers when assets change
  // ============================================================

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Remove old markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    assets.forEach((asset) => {
      const color = RISK_COLORS[asset.risk_level] || RISK_COLORS.Low;
      const size = RISK_SIZES[asset.risk_level] || RISK_SIZES.Low;

      // Create a circular marker element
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

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onAssetClick(asset.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([asset.lon, asset.lat])
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [assets, onAssetClick]);

  // ============================================================
  // Show popup for selected asset
  // ============================================================

  const showPopup = useCallback(
    (asset: Asset) => {
      const map = mapRef.current;
      if (!map) return;

      // Remove existing popup
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }

      const color = RISK_COLORS[asset.risk_level] || RISK_COLORS.Low;

      const popupHTML = `
        <div class="asset-popup">
          <div class="asset-popup__header">
            <span class="asset-popup__name">${escapeHtml(asset.name)}</span>
            <button class="asset-popup__close" data-popup-close="true">&times;</button>
          </div>
          <div class="asset-popup__score-row">
            <span class="asset-popup__total-label">Total:</span>
            <span class="asset-popup__total-value" style="color:${color}">${asset.total_score.toFixed(1)}</span>
            <span class="asset-popup__badge" style="background:${color}">${asset.risk_level}</span>
          </div>
          <div class="asset-popup__bars">
            ${renderBar("Flood", asset.flood_score, "#2196F3")}
            ${renderBar("Water", asset.water_score, "#FF9800")}
            ${renderBar("Biodiv", asset.biodiv_score, "#4CAF50")}
          </div>
          ${asset.description ? `<div class="asset-popup__description">${escapeHtml(asset.description)}</div>` : ""}
        </div>
      `;

      const popup = new maplibregl.Popup({
        closeOnClick: false,
        closeButton: false,
        maxWidth: "320px",
        offset: 12,
      })
        .setLngLat([asset.lon, asset.lat])
        .setHTML(popupHTML)
        .addTo(map);

      // Handle close button click
      const popupEl = popup.getElement();
      if (popupEl) {
        popupEl.addEventListener("click", (e) => {
          const target = e.target as HTMLElement;
          if (target.getAttribute("data-popup-close") === "true") {
            onPopupClose();
          }
        });
      }

      popupRef.current = popup;

      // Fly to asset location
      map.flyTo({
        center: [asset.lon, asset.lat],
        zoom: Math.max(map.getZoom(), 13),
        duration: 800,
      });
    },
    [onPopupClose]
  );

  useEffect(() => {
    if (!selectedAssetId) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      return;
    }

    const asset = assets.find((a) => a.id === selectedAssetId);
    if (asset) {
      showPopup(asset);
    }
  }, [selectedAssetId, assets, showPopup]);

  // ============================================================
  // Render GeoJSON layers
  // ============================================================

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Wait for map style to load
    const applyLayers = () => {
      // Determine which layer IDs should be active
      const desiredLayerIds = new Set(Object.keys(layerData));

      // Remove layers that should no longer be shown
      layerIdsRef.current.forEach((layerId) => {
        if (!desiredLayerIds.has(layerId)) {
          const fillId = `layer-fill-${layerId}`;
          const outlineId = `layer-outline-${layerId}`;
          const sourceId = `layer-source-${layerId}`;

          if (map.getLayer(fillId)) {
            map.removeLayer(fillId);
          }
          if (map.getLayer(outlineId)) {
            map.removeLayer(outlineId);
          }
          if (map.getSource(sourceId)) {
            map.removeSource(sourceId);
          }

          layerIdsRef.current.delete(layerId);
          sourceIdsRef.current.delete(sourceId);
        }
      });

      // Add or update layers
      Object.entries(layerData).forEach(([layerId, geojson]) => {
        const fillId = `layer-fill-${layerId}`;
        const outlineId = `layer-outline-${layerId}`;
        const sourceId = `layer-source-${layerId}`;
        const color = layerColors[layerId] || "#1565C0";

        if (map.getSource(sourceId)) {
          // Update existing source
          const source = map.getSource(sourceId) as maplibregl.GeoJSONSource;
          source.setData(geojson as GeoJSON.GeoJSON);
        } else {
          // Add new source and layers
          map.addSource(sourceId, {
            type: "geojson",
            data: geojson as GeoJSON.GeoJSON,
          });

          // Add fill layer with 30% opacity (on top of base tiles)
          map.addLayer({
            id: fillId,
            type: "fill",
            source: sourceId,
            paint: {
              "fill-color": color,
              "fill-opacity": 0.3,
            },
          });

          // Add outline layer
          map.addLayer({
            id: outlineId,
            type: "line",
            source: sourceId,
            paint: {
              "line-color": color,
              "line-width": 1.5,
              "line-opacity": 0.7,
            },
          });

          layerIdsRef.current.add(layerId);
          sourceIdsRef.current.add(sourceId);
        }
      });
    };

    if (map.isStyleLoaded()) {
      applyLayers();
    } else {
      map.on("load", applyLayers);
    }
  }, [layerData, layerColors]);

  return <div ref={mapContainerRef} className="map-container" />;
}

// ============================================================
// Helpers
// ============================================================

function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function renderBar(label: string, value: number, color: string): string {
  const percentage = (value / 5) * 100;
  return `
    <div class="asset-popup__bar-row">
      <span class="asset-popup__bar-label">${label}</span>
      <div class="asset-popup__bar-track">
        <div class="asset-popup__bar-fill" style="width:${percentage}%;background:${color}"></div>
      </div>
      <span class="asset-popup__bar-value">${value.toFixed(1)}</span>
    </div>
  `;
}
