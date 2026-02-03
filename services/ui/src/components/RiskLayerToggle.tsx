import type { LayerMeta } from "@/pages/index";

// ============================================================
// Props
// ============================================================

interface RiskLayerToggleProps {
  layers: LayerMeta[];
  enabledLayers: Record<string, boolean>;
  onToggle: (layerId: string, enabled: boolean) => void;
}

// ============================================================
// Component
// ============================================================

export default function RiskLayerToggle({
  layers,
  enabledLayers,
  onToggle,
}: RiskLayerToggleProps) {
  if (layers.length === 0) return null;

  return (
    <div className="layer-toggle">
      <div className="layer-toggle__title">Layers</div>
      {layers.map((layer) => (
        <label key={layer.id} className="layer-toggle__item">
          <input
            type="checkbox"
            checked={!!enabledLayers[layer.id]}
            onChange={(e) => onToggle(layer.id, e.target.checked)}
          />
          <span
            className="layer-toggle__color-dot"
            style={{ backgroundColor: layer.color }}
          />
          <span className="layer-toggle__label">{layer.name}</span>
        </label>
      ))}
    </div>
  );
}
