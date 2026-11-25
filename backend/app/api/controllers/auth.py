from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_auth_service
from app.core.config import settings
from app.core.security import create_access_token
from app.models.user import User
from app.schemas.user import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def _auth_response(user: User) -> AuthResponse:
    token = create_access_token(
        subject=str(user.id),
        secret=settings.secret_key,
        ttl_minutes=settings.access_token_ttl_minutes,
        issuer=settings.token_issuer,
        extra={"role": user.role.value},
    )
    return AuthResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    data: RegisterRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> AuthResponse:
    user = service.register(data.email, data.name, data.password, data.role)
    return _auth_response(user)


@router.post("/login", response_model=AuthResponse)
def login(
    data: LoginRequest,
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> AuthResponse:
    user = service.authenticate(data.email, data.password)
    return _auth_response(user)
