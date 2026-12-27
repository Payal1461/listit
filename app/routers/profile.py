"""The seller's profile. OWNER becomes the Firebase user id once login is added."""
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Profile
from app.tenancy import current_owner

router = APIRouter(prefix="/profile", tags=["profile"])


class ProfileData(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, from_attributes=True)

    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(default="", pattern=r"^([6-9][0-9]{9})?$")
    business_name: str = Field(default="", max_length=100)
    business_type: Literal["baker", "tailor", "tiffin", "other"] = "other"
    state: str = Field(min_length=2, max_length=60)


@router.get("", response_model=ProfileData | None)
def get_profile(db: Session = Depends(get_db)):
    return db.get(Profile, current_owner.get())


@router.put("", response_model=ProfileData)
def save_profile(data: ProfileData, db: Session = Depends(get_db)):
    profile = db.get(Profile, current_owner.get()) or Profile(owner_id=current_owner.get())
    for key, value in data.model_dump().items():
        setattr(profile, key, value)
    db.add(profile)
    db.commit()
    return profile
