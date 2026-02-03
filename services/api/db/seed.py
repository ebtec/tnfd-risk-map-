"""Seed the database with demo asset data from CSV.

Reads demo_assets.csv and weights.yaml, calculates total_score and risk_level,
then inserts rows into the assets table.  Skips seeding if the table already
contains data.
"""

import csv
import logging
import os

import yaml
from sqlalchemy.orm import Session

from db.connection import SessionLocal
from db.models import Asset

logger = logging.getLogger(__name__)

CSV_PATH = os.environ.get("DEMO_ASSETS_PATH", "/app/data/demo_assets.csv")
WEIGHTS_PATH = os.environ.get("WEIGHTS_PATH", "/app/shared/scoring/weights.yaml")


def _load_weights(path: str) -> dict:
    """Load scoring weights from a YAML file."""
    with open(path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def _calculate_total_score(
    flood_score: float,
    water_score: float,
    biodiv_score: float,
    bcp_critical: bool,
    weights: dict,
) -> float:
    """Calculate the weighted total risk score.

    Formula:
        total = (flood * w_flood + water * w_water + biodiv * w_biodiv)
                * importance_multiplier
    """
    layers = weights["layers"]
    w_flood = layers["flood"]["weight"]
    w_water = layers["water_stress"]["weight"]
    w_biodiv = layers["biodiversity"]["weight"]

    raw = flood_score * w_flood + water_score * w_water + biodiv_score * w_biodiv

    multiplier_cfg = weights.get("importance_multiplier", {})
    multiplier = (
        multiplier_cfg.get("bcp_critical", 1.2)
        if bcp_critical
        else multiplier_cfg.get("default", 1.0)
    )

    return round(raw * multiplier, 4)


def _determine_risk_level(total_score: float, weights: dict) -> str:
    """Map total_score to Low / Medium / High using threshold config."""
    thresholds = weights.get("thresholds", {})
    low_max = thresholds.get("low", {}).get("max", 2.0)
    medium_max = thresholds.get("medium", {}).get("max", 3.5)

    if total_score <= low_max:
        return "Low"
    if total_score <= medium_max:
        return "Medium"
    return "High"


def seed_assets() -> None:
    """Read CSV + weights, compute scores, and insert into DB."""
    db: Session = SessionLocal()
    try:
        # Skip if already seeded
        existing_count = db.query(Asset).count()
        if existing_count > 0:
            logger.info(
                "Assets table already has %d rows — skipping seed.", existing_count
            )
            return

        # Load weights
        if not os.path.isfile(WEIGHTS_PATH):
            logger.warning("Weights file not found at %s — using defaults.", WEIGHTS_PATH)
            weights = {
                "layers": {
                    "flood": {"weight": 0.45},
                    "water_stress": {"weight": 0.25},
                    "biodiversity": {"weight": 0.20},
                },
                "thresholds": {"low": {"max": 2.0}, "medium": {"max": 3.5}},
                "importance_multiplier": {"bcp_critical": 1.2, "default": 1.0},
            }
        else:
            weights = _load_weights(WEIGHTS_PATH)

        # Load CSV
        if not os.path.isfile(CSV_PATH):
            logger.error("Demo assets CSV not found at %s — cannot seed.", CSV_PATH)
            return

        with open(CSV_PATH, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            count = 0
            for row in reader:
                flood = float(row["flood_score"])
                water = float(row["water_score"])
                biodiv = float(row["biodiv_score"])
                bcp = row["bcp_critical"].strip().lower() == "true"

                total = _calculate_total_score(flood, water, biodiv, bcp, weights)
                level = _determine_risk_level(total, weights)

                asset = Asset(
                    id=row["id"].strip(),
                    name=row["name"].strip(),
                    lat=float(row["lat"]),
                    lon=float(row["lon"]),
                    flood_score=flood,
                    water_score=water,
                    biodiv_score=biodiv,
                    total_score=total,
                    risk_level=level,
                    bcp_critical=bcp,
                    description=row.get("description", "").strip() or None,
                )
                db.add(asset)
                count += 1

        db.commit()
        logger.info("Seeded %d assets into the database.", count)
    except Exception:
        db.rollback()
        logger.exception("Error seeding assets.")
        raise
    finally:
        db.close()
