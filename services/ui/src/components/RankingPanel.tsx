import { useMemo } from "react";
import type { Asset } from "@/pages/index";

// ============================================================
// Constants
// ============================================================

const RISK_COLORS: Record<string, string> = {
  High: "#E53935",
  Medium: "#FB8C00",
  Low: "#43A047",
};

const BAR_SEGMENT_COLORS = {
  flood: "#2196F3",
  water: "#FF9800",
  biodiv: "#4CAF50",
};

const TOP_N = 10;

// ============================================================
// Props
// ============================================================

interface RankingPanelProps {
  assets: Asset[];
  selectedAssetId: string | null;
  onAssetSelect: (assetId: string) => void;
  loading: boolean;
}

// ============================================================
// Component
// ============================================================

export default function RankingPanel({
  assets,
  selectedAssetId,
  onAssetSelect,
  loading,
}: RankingPanelProps) {
  // Sort assets by total_score descending and take top 10
  const topAssets = useMemo(() => {
    return [...assets]
      .sort((a, b) => b.total_score - a.total_score)
      .slice(0, TOP_N);
  }, [assets]);

  return (
    <div className="ranking-panel">
      <div className="ranking-panel__title">
        リスクランキング Top {TOP_N}
      </div>

      {loading && (
        <div style={{ padding: "20px", textAlign: "center", color: "#999" }}>
          Loading...
        </div>
      )}

      {!loading && topAssets.length === 0 && (
        <div style={{ padding: "20px", textAlign: "center", color: "#999" }}>
          No data available
        </div>
      )}

      <ul className="ranking-panel__list">
        {topAssets.map((asset, index) => {
          const isSelected = asset.id === selectedAssetId;
          const riskColor = RISK_COLORS[asset.risk_level] || RISK_COLORS.Low;

          // Calculate bar segment widths (proportional to max score of 5)
          const floodWidth = (asset.flood_score / 5) * 100;
          const waterWidth = (asset.water_score / 5) * 100;
          const biodivWidth = (asset.biodiv_score / 5) * 100;

          return (
            <li
              key={asset.id}
              className={`ranking-item ${isSelected ? "ranking-item--selected" : ""}`}
              onClick={() => onAssetSelect(asset.id)}
            >
              {/* Rank number */}
              <span className="ranking-item__rank">{index + 1}</span>

              {/* Asset info */}
              <div className="ranking-item__info">
                <div className="ranking-item__name">{asset.name}</div>
                {/* Mini bar visualization */}
                <div className="ranking-item__bar-container">
                  <div
                    className="ranking-item__bar-segment"
                    style={{
                      width: `${floodWidth}%`,
                      backgroundColor: BAR_SEGMENT_COLORS.flood,
                    }}
                  />
                  <div
                    className="ranking-item__bar-segment"
                    style={{
                      width: `${waterWidth}%`,
                      backgroundColor: BAR_SEGMENT_COLORS.water,
                    }}
                  />
                  <div
                    className="ranking-item__bar-segment"
                    style={{
                      width: `${biodivWidth}%`,
                      backgroundColor: BAR_SEGMENT_COLORS.biodiv,
                    }}
                  />
                </div>
              </div>

              {/* Score */}
              <span
                className="ranking-item__score"
                style={{ color: riskColor }}
              >
                {asset.total_score.toFixed(1)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
