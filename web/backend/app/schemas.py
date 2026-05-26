from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr


# Auth
class UserCreate(BaseModel):
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None


# Pipeline Presets
class PipelinePresetCreate(BaseModel):
    name: str
    nodes_json: str


class PipelinePresetResponse(BaseModel):
    id: int
    user_id: int
    name: str
    nodes_json: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# Analysis Results
class AnalysisResultCreate(BaseModel):
    image_name: str
    confluency: float
    metadata_json: str
    csv_data: Optional[str] = None


class AnalysisResultResponse(BaseModel):
    id: int
    user_id: int
    image_name: str
    confluency: float
    metadata_json: str
    csv_data: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
