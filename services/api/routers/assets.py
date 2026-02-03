"""Router for asset (site) endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from db.connection import get_db
from db.models import Asset as AssetModel
from schemas import Asset as AssetSchema

router = APIRouter(tags=["assets"])


@router.get("/assets", response_model=list[AssetSchema])
def list_assets(db: Session = Depends(get_db)):
    """Return all assets sorted by total_score descending."""
    assets = (
        db.query(AssetModel)
        .order_by(AssetModel.total_score.desc())
        .all()
    )
    return assets
