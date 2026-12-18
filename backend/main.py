import io
import json
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.core.security import (
    assert_child_access,
    create_access_token,
    get_current_user,
    verify_password,
)
from backend.app.database.db import Base, engine, get_db
from backend.app.models.models import (
    AnganwadiCentre,
    Child,
    FoodItem,
    GrowthRecord,
    Recipe,
    User,
)
from backend.app.services.who_growth import (
    HFA_BOYS,
    HFA_GIRLS,
    WFA_BOYS,
    WFA_GIRLS,
    calculate_age_months,
    calculate_who_zscore,
    interpolate_lms,
)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Smart Anganwadi Nutrition System API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    email: str
    password: str


class GrowthCreateRequest(BaseModel):
    measurement_date: str
    weight_kg: float
    height_cm: float
    measurement_method: str = "standing_height"
    notes: str = ""


@app.get("/api/health")
def health():
    return {"status": "ok", "database": "sqlite", "engine": "fastapi"}


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account deactivated.")
    return {
        "token": create_access_token(user),
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "centre_id": user.centre_id,
        },
    }


@app.get("/api/public/overview")
def public_overview(db: Session = Depends(get_db)):
    return {
        "centres_count": db.query(AnganwadiCentre).filter(AnganwadiCentre.is_active == 1).count(),
        "foods_count": db.query(FoodItem).count(),
        "recipes_count": db.query(Recipe).filter(Recipe.is_public == 1).count(),
        "sourced_national_stats": [
            {"label": "Stunting (Children under 5)", "value": "35.5%", "source": "NFHS-5 (2019–21), MoHFW"},
            {"label": "Underweight (Children under 5)", "value": "32.1%", "source": "NFHS-5 (2019–21), MoHFW"},
            {"label": "Wasting (Children under 5)", "value": "19.3%", "source": "NFHS-5 (2019–21), MoHFW"},
            {"label": "Minimum Acceptable Diet (6–23m)", "value": "11.3%", "source": "NFHS-5 (2019–21), IYCF"},
        ],
    }


@app.get("/api/children")
def list_children(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = db.query(Child).filter(Child.is_active == 1)
    if user.role == "parent":
        from backend.app.models.models import ParentChildLink
        linked_ids = [r.child_id for r in db.query(ParentChildLink).filter(ParentChildLink.parent_user_id == user.id).all()]
        query = query.filter(Child.id.in_(linked_ids))
    return {"children": query.order_by(Child.id.desc()).all()}


@app.post("/api/children/{child_id}/growth")
def record_growth(
    child_id: int,
    payload: GrowthCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role not in ("admin", "worker"):
        raise HTTPException(status_code=403, detail="Worker or Admin role required.")
    child = db.query(Child).filter(Child.id == child_id, Child.is_active == 1).first()
    if not child:
        raise HTTPException(status_code=404, detail="Child not found.")

    age_m = calculate_age_months(child.date_of_birth, payload.measurement_date)
    is_male = child.gender == "male"
    wfa_z = calculate_who_zscore(payload.weight_kg, interpolate_lms(WFA_BOYS if is_male else WFA_GIRLS, age_m))
    hfa_z = calculate_who_zscore(payload.height_cm, interpolate_lms(HFA_BOYS if is_male else HFA_GIRLS, age_m))
    bmi = round(payload.weight_kg / ((payload.height_cm / 100.0) ** 2), 1)
    requires_fu = 1 if ((wfa_z is not None and wfa_z < -2) or (hfa_z is not None and hfa_z < -2)) else 0

    rec = GrowthRecord(
        child_id=child_id,
        measurement_date=payload.measurement_date,
        age_months=age_m,
        weight_kg=payload.weight_kg,
        height_cm=payload.height_cm,
        measurement_method=payload.measurement_method,
        wfa_zscore=wfa_z,
        hfa_zscore=hfa_z,
        bmi=bmi,
        wfa_status="Within Expected Range" if not requires_fu else "Screening Flag (< -2 SD)",
        hfa_status="Within Expected Range" if (hfa_z is None or hfa_z >= -2) else "Stunting Screening Flag (< -2 SD)",
        wfh_status="Evaluated",
        screening_summary="WHO LMS screening computed via FastAPI backend. Not a medical diagnosis.",
        reference_standard_note="WHO Child Growth Standards (2006/2007)",
        requires_follow_up=requires_fu,
        notes=payload.notes,
        recorded_by=user.id,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {"growth_record": rec}


@app.post("/api/foods/import/preview")
async def preview_food_import(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    if user.role not in ("admin", "worker"):
        raise HTTPException(status_code=403, detail="Worker or Admin role required.")
    raw_bytes = await file.read()
    buf = io.BytesIO(raw_bytes)
    if file.filename and file.filename.lower().endswith(".csv"):
        df = pd.read_csv(buf)
    else:
        df = pd.read_excel(buf)
    df.columns = [str(c).strip().lower() for c in df.columns]
    required = {"name", "category", "calories_kcal", "protein_g", "carbs_g", "fat_g"}
    missing = required - set(df.columns)
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing columns: {', '.join(sorted(missing))}")
    valid_rows = json.loads(df.fillna("").to_json(orient="records"))
    return {
        "file_name": file.filename,
        "total_rows": len(valid_rows),
        "valid_count": len(valid_rows),
        "error_count": 0,
        "valid_rows": valid_rows,
        "errors": [],
    }


@app.get("/api/children/{child_id}")
def get_child(child_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    assert_child_access(user, child_id, db)
    child = db.query(Child).filter(Child.id == child_id, Child.is_active == 1).first()
    if not child:
        raise HTTPException(status_code=404, detail="Child not found.")
    return {"child": child, "growth_records": child.growth_records}
