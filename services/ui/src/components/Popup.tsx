import type { Asset } from "@/pages/index";

// ============================================================
// Constants
// ============================================================

const RISK_COLORS: Record<string, string> = {
  High: "#E53935",
  Medium: "#FB8C00",
  Low: "#43A047",
};

const BAR_COLORS = {
  flood: "#2196F3",
  water: "#FF9800",
  biodiv: "#4CAF50",
};

// ============================================================
// Props
// ============================================================

interface PopupProps {
  asset: Asset;
  onClose: () => void;
}

// ============================================================
// Component
// ============================================================

/**
 * Popup component for displaying asset risk score breakdown.
 *
 * This is a React component version of the popup. The Map.tsx component
 * uses an HTML-string popup (via MapLibre's Popup API) for direct map
 * integration. This component can be used for standalone rendering
 * outside the map if needed.
 */
export default function Popup({ asset, onClose }: PopupProps) {
  const riskColor = RISK_COLORS[asset.risk_level] || RISK_COLORS.Low;

  return (
    <div className="asset-popup">
      {/* Header */}
      <div className="asset-popup__header">
        <span className="asset-popup__name">{asset.name}</span>
        <button className="asset-popup__close" onClick={onClose}>
          &times;
        </button>
      </div>

      {/* Total score with risk badge */}
      <div className="asset-popup__score-row">
        <span className="asset-popup__total-label">Total:</span>
        <span
          className="asset-popup__total-value"
          style={{ color: riskColor }}
        >
          {asset.total_score.toFixed(1)}
        </span>
        <span
          className="asset-popup__badge"
          style={{ backgroundColor: riskColor }}
        >
          {asset.risk_level}
        </span>
      </div>

      {/* Score breakdown bars */}
      <div className="asset-popup__bars">
        <ScoreBar
          label="Flood"
          value={asset.flood_score}
          color={BAR_COLORS.flood}
        />
        <ScoreBar
          label="Water"
          value={asset.water_score}
          color={BAR_COLORS.water}
        />
        <ScoreBar
          label="Biodiv"
          value={asset.biodiv_score}
          color={BAR_COLORS.biodiv}
        />
      </div>

      {/* Description */}
      {asset.description && (
        <div className="asset-popup__description">{asset.description}</div>
      )}
    </div>
  );
}

// ============================================================
// Sub-component
// ============================================================

interface ScoreBarProps {
  label: string;
  value: number;
  color: string;
}

function ScoreBar({ label, value, color }: ScoreBarProps) {
  const percentage = (value / 5) * 100;

  return (
    <div className="asset-popup__bar-row">
      <span className="asset-popup__bar-label">{label}</span>
      <div className="asset-popup__bar-track">
        <div
          className="asset-popup__bar-fill"
          style={{ width: `${percentage}%`, backgroundColor: color }}
        />
      </div>
      <span className="asset-popup__bar-value">{value.toFixed(1)}</span>
    </div>
  );
}
