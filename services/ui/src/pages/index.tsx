import { useEffect, useState, useCallback } from "react";
import Head from "next/head";
import MapView from "@/components/Map";
import RankingPanel from "@/components/RankingPanel";
import RiskLayerToggle from "@/components/RiskLayerToggle";

// ============================================================
// Types
// ============================================================

export interface Asset {
  id: string;
  name: string;
  lat: number;
  lon: number;
  flood_score: number;
  water_score: number;
  biodiv_score: number;
  total_score: number;
  risk_level: string;
  bcp_critical: boolean;
  description: string | null;
}

export interface LayerMeta {
  id: string;
  name: string;
  type: string;
  default_on: boolean;
  color: string;
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    geometry: {
      type: string;
      coordinates: unknown;
    };
    properties: Record<string, unknown>;
  }>;
}

// ============================================================
// Component
// ============================================================

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function Home() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [layers, setLayers] = useState<LayerMeta[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [enabledLayers, setEnabledLayers] = useState<Record<string, boolean>>(
    {}
  );
  const [layerGeoJSON, setLayerGeoJSON] = useState<
    Record<string, GeoJSONFeatureCollection>
  >({});
  const [loading, setLoading] = useState(true);

  // Fetch assets and layers on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const [assetsRes, layersRes] = await Promise.all([
          fetch(`${API_URL}/assets`),
          fetch(`${API_URL}/layers`),
        ]);

        if (assetsRes.ok) {
          const assetsData: Asset[] = await assetsRes.json();
          setAssets(assetsData);
        } else {
          console.error("Failed to fetch assets:", assetsRes.status);
        }

        if (layersRes.ok) {
          const layersData: LayerMeta[] = await layersRes.json();
          setLayers(layersData);

          // Set initial enabled state from default_on
          const initialEnabled: Record<string, boolean> = {};
          layersData.forEach((layer) => {
            initialEnabled[layer.id] = layer.default_on;
          });
          setEnabledLayers(initialEnabled);
        } else {
          console.error("Failed to fetch layers:", layersRes.status);
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // Fetch GeoJSON for enabled layers
  useEffect(() => {
    async function fetchLayerGeoJSON(layerId: string) {
      try {
        const res = await fetch(`${API_URL}/layers/${layerId}`);
        if (res.ok) {
          const geojson: GeoJSONFeatureCollection = await res.json();
          setLayerGeoJSON((prev) => ({ ...prev, [layerId]: geojson }));
        } else {
          console.error(`Failed to fetch layer ${layerId}:`, res.status);
        }
      } catch (err) {
        console.error(`Failed to fetch layer ${layerId}:`, err);
      }
    }

    Object.entries(enabledLayers).forEach(([layerId, isEnabled]) => {
      if (isEnabled && !layerGeoJSON[layerId]) {
        fetchLayerGeoJSON(layerId);
      }
    });
  }, [enabledLayers, layerGeoJSON]);

  const handleLayerToggle = useCallback(
    (layerId: string, enabled: boolean) => {
      setEnabledLayers((prev) => ({ ...prev, [layerId]: enabled }));
    },
    []
  );

  const handleAssetSelect = useCallback((assetId: string) => {
    setSelectedAssetId(assetId);
  }, []);

  const handlePopupClose = useCallback(() => {
    setSelectedAssetId(null);
  }, []);

  // Build active layers map (only enabled ones with loaded GeoJSON)
  const activeLayerData: Record<string, GeoJSONFeatureCollection> = {};
  Object.entries(enabledLayers).forEach(([layerId, isEnabled]) => {
    if (isEnabled && layerGeoJSON[layerId]) {
      activeLayerData[layerId] = layerGeoJSON[layerId];
    }
  });

  // Build a color map from layer metadata
  const layerColors: Record<string, string> = {};
  layers.forEach((layer) => {
    layerColors[layer.id] = layer.color;
  });

  return (
    <>
      <Head>
        <title>TNFD Risk Map</title>
        <meta
          name="description"
          content="TNFD Site-Level Natural Risk Map"
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* Header */}
      <header className="header">TNFD 拠点自然リスクマップ</header>

      {/* Main layout */}
      <div className="main-layout">
        {/* Left Panel */}
        <aside className="left-panel">
          <RankingPanel
            assets={assets}
            selectedAssetId={selectedAssetId}
            onAssetSelect={handleAssetSelect}
            loading={loading}
          />
        </aside>

        {/* Map Area */}
        <div className="map-area">
          <MapView
            assets={assets}
            selectedAssetId={selectedAssetId}
            onAssetClick={handleAssetSelect}
            onPopupClose={handlePopupClose}
            layerData={activeLayerData}
            layerColors={layerColors}
          />
          <RiskLayerToggle
            layers={layers}
            enabledLayers={enabledLayers}
            onToggle={handleLayerToggle}
          />
        </div>
      </div>
    </>
  );
}
