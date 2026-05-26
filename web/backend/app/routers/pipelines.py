from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app import models, schemas
from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/pipelines", tags=["pipelines"])


@router.get("", response_model=List[schemas.PipelinePresetResponse])
def list_presets(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(models.PipelinePreset).filter(models.PipelinePreset.user_id == current_user.id).all()


@router.post("", response_model=schemas.PipelinePresetResponse)
def create_preset(preset: schemas.PipelinePresetCreate, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    db_preset = models.PipelinePreset(
        user_id=current_user.id,
        name=preset.name,
        nodes_json=preset.nodes_json,
    )
    db.add(db_preset)
    db.commit()
    db.refresh(db_preset)
    return db_preset


@router.get("/{preset_id}", response_model=schemas.PipelinePresetResponse)
def get_preset(preset_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(models.PipelinePreset).filter(
        models.PipelinePreset.id == preset_id,
        models.PipelinePreset.user_id == current_user.id,
    ).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preset not found")
    return p


@router.put("/{preset_id}", response_model=schemas.PipelinePresetResponse)
def update_preset(preset_id: int, preset: schemas.PipelinePresetCreate, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(models.PipelinePreset).filter(
        models.PipelinePreset.id == preset_id,
        models.PipelinePreset.user_id == current_user.id,
    ).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preset not found")
    p.name = preset.name
    p.nodes_json = preset.nodes_json
    db.commit()
    db.refresh(p)
    return p


@router.delete("/{preset_id}")
def delete_preset(preset_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(models.PipelinePreset).filter(
        models.PipelinePreset.id == preset_id,
        models.PipelinePreset.user_id == current_user.id,
    ).first()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Preset not found")
    db.delete(p)
    db.commit()
    return {"detail": "Preset deleted"}
