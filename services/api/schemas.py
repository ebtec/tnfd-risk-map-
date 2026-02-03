"""Pydantic schemas for the TNFD Risk Map API."""

from pydantic import BaseModel


class Asset(BaseModel):
    """Schema for a risk-assessed asset / site."""

    id: str
    name: str
    lat: float
    lon: float
    flood_score: float
    water_score: float
    biodiv_score: float
    total_score: float
    risk_level: str
    bcp_critical: bool
    description: str | None = None

    model_config = {"from_attributes": True}


class LayerMeta(BaseModel):
    """Metadata for a risk layer (flood, water stress, biodiversity)."""

    id: str
    name: str
    type: str
    default_on: bool
    color: str
