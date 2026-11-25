from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.controllers import auth, bookings, events, users
from app.core.config import settings
from app.services.errors import DomainError

app = FastAPI(title="Rendezvous API", version=settings.api_version)

for router in (auth.router, users.router, events.router, bookings.router):
    app.include_router(router, prefix="/api")


@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    """Один обработчик переводит доменные исключения в HTTP-коды."""
    return JSONResponse(status_code=exc.status_code, content={"detail": str(exc)})


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
