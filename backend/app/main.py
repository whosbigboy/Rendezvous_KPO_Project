from fastapi import FastAPI

from app.api.controllers.events import router as events_router

app = FastAPI(title="Rendezvous API", version="0.1.0")
app.include_router(events_router, prefix="/api")


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
