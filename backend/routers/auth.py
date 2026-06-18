# Simple note: Auth routes for signup, login, and current user profile actions.
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import UpdateProfile, UserCreate, UserLogin, ResetPasswordRequest
from security import get_password_hash, verify_password, create_access_token, get_current_user
from schemas import UserResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


# =========================
# SIGNUP
# =========================
@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(user: UserCreate, db: Session = Depends(get_db)):
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    new_user = User(
        full_name=user.full_name,
        email=user.email,
        password_hash=get_password_hash(user.password),
        role=user.role,      # default role
        expertise_keywords=user.expertise_keywords,
        is_active=True
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "message": "User registered successfully"
    }


# =========================
# LOGIN
# =========================
@router.post("/login")
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="User account is deactivated"
        )

    token = create_access_token({"sub": str(user.user_id)})

    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role
    }


# =========================
# RESET PASSWORD (DEMO)
# =========================
@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not verify_password(data.old_password, user.password_hash):
        raise HTTPException(status_code=401, detail="Old password is incorrect")

    user.password_hash = get_password_hash(data.new_password)
    db.commit()

    return {"message": "Password updated successfully"}


# ==================================================
# UPDATE CURRENT USER PROFILE
# ==================================================
@router.put("/me")
def update_me(
    data: UpdateProfile,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if data.full_name:
        current_user.full_name = data.full_name

    if data.password:
        current_user.password_hash = get_password_hash(data.password)

    if data.expertise_keywords is not None:
        current_user.expertise_keywords = data.expertise_keywords
    if data.profile_picture is not None:
        current_user.profile_picture = data.profile_picture

    db.commit()
    db.refresh(current_user)

    return {
        "message": "Profile updated successfully"
    }

# =========================
# GET CURRENT USER
# =========================
@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "user_id": current_user.user_id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role,
        "is_active": current_user.is_active,
        "expertise_keywords": current_user.expertise_keywords,
        "profile_picture": current_user.profile_picture
    }

