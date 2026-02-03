"""SQLAlchemy ORM models for the TNFD Risk Map."""

from sqlalchemy import Boolean, Column, Float, String, Text
from sqlalchemy.orm import declarative_base
from geoalchemy2 import Geometry

Base = declarative_base()


class Asset(Base):
    """A physical site / asset with associated nature-risk scores."""

    __tablename__ = "assets"

    id = Column(String(16), primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    flood_score = Column(Float, nullable=False, default=0.0)
    water_score = Column(Float, nullable=False, default=0.0)
    biodiv_score = Column(Float, nullable=False, default=0.0)
    total_score = Column(Float, nullable=False, default=0.0)
    risk_level = Column(String(16), nullable=False, default="Low")
    bcp_critical = Column(Boolean, nullable=False, default=False)
    description = Column(Text, nullable=True)

    # PostGIS geometry column (POINT, SRID 4326) for future spatial queries.
    geom = Column(
        Geometry(geometry_type="POINT", srid=4326),
        nullable=True,
    )

    def __repr__(self) -> str:
        return f"<Asset {self.id} {self.name} score={self.total_score}>"
