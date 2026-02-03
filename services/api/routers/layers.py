"""Router for risk-layer metadata and GeoJSON endpoints."""

import json
import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from schemas import LayerMeta

router = APIRouter(tags=["layers"])

# Static layer metadata
LAYERS: list[LayerMeta] = [
    LayerMeta(
        id="flood",
        name="Flood Hazard",
        type="geojson",
        default_on=True,
        color="#E53935",
    ),
    LayerMeta(
        id="water_stress",
        name="Water Stress",
        type="geojson",
        default_on=True,
        color="#1E88E5",
    ),
    LayerMeta(
        id="biodiversity",
        name="Biodiversity",
        type="geojson",
        default_on=False,
        color="#43A047",
    ),
]

# Mapping from layer id to GeoJSON filename
LAYER_FILES: dict[str, str] = {
    "flood": "flood_hazard.geojson",
    "water_stress": "water_stress.geojson",
    "biodiversity": "biodiversity.geojson",
}

GEOJSON_DIR = os.environ.get("GEOJSON_DIR", "/app/data/demo_layers")


@router.get("/layers", response_model=list[LayerMeta])
def list_layers():
    """Return metadata for all available risk layers."""
    return LAYERS


@router.get("/layers/{layer_id}")
def get_layer_geojson(layer_id: str):
    """Return the GeoJSON FeatureCollection for the given layer."""
    filename = LAYER_FILES.get(layer_id)
    if filename is None:
        raise HTTPException(
            status_code=404,
            detail=f"Layer '{layer_id}' not found. Available layers: {list(LAYER_FILES.keys())}",
        )

    filepath = os.path.join(GEOJSON_DIR, filename)
    if not os.path.isfile(filepath):
        raise HTTPException(
            status_code=404,
            detail=f"GeoJSON file not found for layer '{layer_id}'.",
        )

    with open(filepath, "r", encoding="utf-8") as f:
        geojson = json.load(f)

    return JSONResponse(content=geojson)
