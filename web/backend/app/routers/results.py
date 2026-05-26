from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session
from typing import List
from app import models, schemas
from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/results", tags=["results"])


@router.get("", response_model=List[schemas.AnalysisResultResponse])
def list_results(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(models.AnalysisResult).filter(models.AnalysisResult.user_id == current_user.id).all()


@router.post("", response_model=schemas.AnalysisResultResponse)
def create_result(result: schemas.AnalysisResultCreate, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    db_result = models.AnalysisResult(
        user_id=current_user.id,
        image_name=result.image_name,
        confluency=result.confluency,
        metadata_json=result.metadata_json,
        csv_data=result.csv_data,
    )
    db.add(db_result)
    db.commit()
    db.refresh(db_result)
    return db_result


@router.get("/{result_id}", response_model=schemas.AnalysisResultResponse)
def get_result(result_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = db.query(models.AnalysisResult).filter(
        models.AnalysisResult.id == result_id,
        models.AnalysisResult.user_id == current_user.id,
    ).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result not found")
    return r


@router.get("/{result_id}/csv")
def download_csv(result_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = db.query(models.AnalysisResult).filter(
        models.AnalysisResult.id == result_id,
        models.AnalysisResult.user_id == current_user.id,
    ).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result not found")
    if not r.csv_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No CSV data available")
    return PlainTextResponse(content=r.csv_data, media_type="text/csv", headers={"Content-Disposition": f"attachment; filename=result_{result_id}.csv"})


@router.delete("/{result_id}")
def delete_result(result_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = db.query(models.AnalysisResult).filter(
        models.AnalysisResult.id == result_id,
        models.AnalysisResult.user_id == current_user.id,
    ).first()
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result not found")
    db.delete(r)
    db.commit()
    return {"detail": "Result deleted"}
