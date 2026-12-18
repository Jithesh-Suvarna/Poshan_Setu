from sqlalchemy import (
    CheckConstraint,
    Column,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship
from backend.app.database.db import Base


class AnganwadiCentre(Base):
    __tablename__ = "anganwadi_centres"

    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    district = Column(String, nullable=False)
    state = Column(String, nullable=False)
    village_ward = Column(String, nullable=False)
    address = Column(Text, nullable=False)
    capacity = Column(Integer, nullable=False, default=40)
    contact_phone = Column(String)
    worker_in_charge = Column(String)
    is_active = Column(Integer, nullable=False, default=1)
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))

    children = relationship("Child", back_populates="centre")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)
    centre_id = Column(Integer, ForeignKey("anganwadi_centres.id", ondelete="SET NULL"))
    is_active = Column(Integer, nullable=False, default=1)
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))

    __table_args__ = (CheckConstraint("role IN ('admin', 'worker', 'parent')"),)


class Child(Base):
    __tablename__ = "children"

    id = Column(Integer, primary_key=True, autoincrement=True)
    child_code = Column(String, unique=True, nullable=False)
    full_name = Column(String, nullable=False)
    date_of_birth = Column(String, nullable=False)
    gender = Column(String, nullable=False)
    parent_name = Column(String, nullable=False)
    parent_phone = Column(String, nullable=False)
    village_address = Column(Text, nullable=False)
    centre_id = Column(Integer, ForeignKey("anganwadi_centres.id", ondelete="RESTRICT"), nullable=False)
    registration_date = Column(String, nullable=False)
    dietary_preference = Column(String, nullable=False, default="vegetarian")
    allergies = Column(Text, nullable=False, default="[]")
    notes = Column(Text, default="")
    consent_recorded = Column(Integer, nullable=False, default=1)
    is_active = Column(Integer, nullable=False, default=1)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))

    centre = relationship("AnganwadiCentre", back_populates="children")
    growth_records = relationship("GrowthRecord", back_populates="child", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("gender IN ('male', 'female')"),
        CheckConstraint("dietary_preference IN ('vegetarian', 'eggetarian', 'non_vegetarian')"),
        Index("idx_children_centre", "centre_id"),
        Index("idx_children_code", "child_code"),
    )


class ParentChildLink(Base):
    __tablename__ = "parent_child_links"

    id = Column(Integer, primary_key=True, autoincrement=True)
    parent_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"), nullable=False)
    relationship_type = Column(String, nullable=False, default="Parent / Guardian")
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))

    __table_args__ = (UniqueConstraint("parent_user_id", "child_id"),)


class GrowthRecord(Base):
    __tablename__ = "growth_records"

    id = Column(Integer, primary_key=True, autoincrement=True)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"), nullable=False)
    measurement_date = Column(String, nullable=False)
    age_months = Column(Float, nullable=False)
    weight_kg = Column(Float, nullable=False)
    height_cm = Column(Float, nullable=False)
    measurement_method = Column(String, nullable=False)
    wfa_zscore = Column(Float)
    hfa_zscore = Column(Float)
    wfh_zscore = Column(Float)
    bmi = Column(Float)
    bmi_zscore = Column(Float)
    wfa_status = Column(String)
    hfa_status = Column(String)
    wfh_status = Column(String)
    screening_summary = Column(Text, nullable=False)
    reference_standard_note = Column(Text, nullable=False)
    requires_follow_up = Column(Integer, nullable=False, default=0)
    notes = Column(Text, default="")
    recorded_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))

    child = relationship("Child", back_populates="growth_records")


class NutritionAssessment(Base):
    __tablename__ = "nutrition_assessments"

    id = Column(Integer, primary_key=True, autoincrement=True)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"), nullable=False)
    growth_record_id = Column(Integer, ForeignKey("growth_records.id", ondelete="SET NULL"))
    assessment_date = Column(String, nullable=False)
    dietary_notes = Column(Text, default="")
    recorded_intake_summary = Column(Text, default="{}")
    estimated_calories_kcal = Column(Float)
    estimated_protein_g = Column(Float)
    potential_gaps = Column(Text, nullable=False, default="[]")
    recommended_food_groups = Column(Text, nullable=False, default="[]")
    follow_up_suggestions = Column(Text, default="")
    data_basis_note = Column(Text, nullable=False)
    assessed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))


class FoodItem(Base):
    __tablename__ = "food_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    local_name = Column(String, default="")
    category = Column(String, nullable=False)
    region = Column(String, nullable=False, default="Pan-Indian")
    reference_qty_g = Column(Float, nullable=False, default=100)
    calories_kcal = Column(Float, nullable=False)
    protein_g = Column(Float, nullable=False)
    carbs_g = Column(Float, nullable=False)
    fat_g = Column(Float, nullable=False)
    fibre_g = Column(Float)
    calcium_mg = Column(Float)
    iron_mg = Column(Float)
    vitamin_a_mcg = Column(Float)
    vitamin_c_mg = Column(Float)
    estimated_cost_inr = Column(Float, nullable=False, default=0)
    allergen_tags = Column(Text, nullable=False, default="[]")
    age_min_months = Column(Integer, nullable=False, default=6)
    source_name = Column(String, nullable=False)
    source_url = Column(String, default="")
    dataset_version = Column(String, nullable=False, default="1.0")
    verification_status = Column(String, nullable=False, default="demonstration_data")
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))


class Recipe(Base):
    __tablename__ = "recipes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)
    region = Column(String, nullable=False, default="Pan-Indian")
    age_group_label = Column(String, nullable=False, default="1–6 years")
    age_min_months = Column(Integer, nullable=False, default=6)
    serving_size_g = Column(Float, nullable=False, default=150)
    servings_count = Column(Integer, nullable=False, default=1)
    prep_time_mins = Column(Integer, nullable=False, default=20)
    dietary_tags = Column(Text, nullable=False, default="[]")
    allergen_tags = Column(Text, nullable=False, default="[]")
    instructions = Column(Text, nullable=False, default="[]")
    image_path = Column(String, default="")
    total_calories_kcal = Column(Float, nullable=False, default=0)
    total_protein_g = Column(Float, nullable=False, default=0)
    total_carbs_g = Column(Float, nullable=False, default=0)
    total_fat_g = Column(Float, nullable=False, default=0)
    total_fibre_g = Column(Float)
    total_calcium_mg = Column(Float)
    total_iron_mg = Column(Float)
    estimated_cost_inr = Column(Float, nullable=False, default=0)
    is_public = Column(Integer, nullable=False, default=1)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    id = Column(Integer, primary_key=True, autoincrement=True)
    recipe_id = Column(Integer, ForeignKey("recipes.id", ondelete="CASCADE"), nullable=False)
    food_item_id = Column(Integer, ForeignKey("food_items.id", ondelete="RESTRICT"), nullable=False)
    quantity_g = Column(Float, nullable=False)
    unit_label = Column(String, default="")
    notes = Column(Text, default="")


class MealPlan(Base):
    __tablename__ = "meal_plans"

    id = Column(Integer, primary_key=True, autoincrement=True)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"))
    plan_title = Column(String, nullable=False)
    target_age_months = Column(Integer, nullable=False)
    dietary_preference = Column(String, nullable=False)
    regional_preference = Column(String, nullable=False)
    allergies_excluded = Column(Text, nullable=False, default="[]")
    daily_budget_inr = Column(Float, nullable=False)
    total_estimated_cost_inr = Column(Float, nullable=False)
    total_calories_kcal = Column(Float, nullable=False)
    total_protein_g = Column(Float, nullable=False)
    total_carbs_g = Column(Float, nullable=False)
    total_fat_g = Column(Float, nullable=False)
    total_calcium_mg = Column(Float)
    total_iron_mg = Column(Float)
    nutrition_target_note = Column(Text, nullable=False)
    engine_notes = Column(Text, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))


class MealPlanItem(Base):
    __tablename__ = "meal_plan_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    meal_plan_id = Column(Integer, ForeignKey("meal_plans.id", ondelete="CASCADE"), nullable=False)
    meal_slot = Column(String, nullable=False)
    meal_name = Column(String, nullable=False)
    recipe_id = Column(Integer, ForeignKey("recipes.id", ondelete="SET NULL"))
    ingredients_json = Column(Text, nullable=False, default="[]")
    portion_info = Column(String, nullable=False)
    calories_kcal = Column(Float, nullable=False)
    protein_g = Column(Float, nullable=False)
    carbs_g = Column(Float, nullable=False)
    fat_g = Column(Float, nullable=False)
    micronutrients_json = Column(Text, nullable=False, default="{}")
    missing_nutrients_note = Column(Text, default="")
    estimated_cost_inr = Column(Float, nullable=False)
    instructions = Column(Text, nullable=False)


class MealDistribution(Base):
    __tablename__ = "meal_distributions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    distribution_date = Column(String, nullable=False)
    centre_id = Column(Integer, ForeignKey("anganwadi_centres.id", ondelete="CASCADE"), nullable=False)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"), nullable=False)
    meal_type = Column(String, nullable=False)
    menu_item = Column(String, nullable=False)
    quantity_served = Column(String, nullable=False)
    attendance_status = Column(String, nullable=False, default="present")
    notes = Column(Text, default="")
    recorded_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id = Column(Integer, primary_key=True, autoincrement=True)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"), nullable=False)
    growth_record_id = Column(Integer, ForeignKey("growth_records.id", ondelete="SET NULL"))
    reason = Column(Text, nullable=False)
    priority = Column(String, nullable=False, default="routine")
    due_date = Column(String, nullable=False)
    status = Column(String, nullable=False, default="pending")
    resolution_notes = Column(Text, default="")
    assigned_to = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
    updated_at = Column(String, nullable=False, server_default=func.datetime("now"))


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    child_id = Column(Integer, ForeignKey("children.id", ondelete="CASCADE"))
    category = Column(String, nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Integer, nullable=False, default=0)
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))


class DatasetSource(Base):
    __tablename__ = "dataset_sources"

    id = Column(Integer, primary_key=True, autoincrement=True)
    dataset_name = Column(String, nullable=False)
    source_name = Column(String, nullable=False)
    source_url = Column(String, default="")
    dataset_version = Column(String, nullable=False)
    file_name = Column(String, default="")
    record_count = Column(Integer, nullable=False, default=0)
    verification_status = Column(String, nullable=False, default="demonstration_data")
    imported_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    imported_at = Column(String, nullable=False, server_default=func.datetime("now"))


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    user_role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    entity_type = Column(String, nullable=False)
    entity_id = Column(String, default="")
    details = Column(Text, default="")
    created_at = Column(String, nullable=False, server_default=func.datetime("now"))
