from datetime import datetime

from pydantic import BaseModel

from app.schemas.user import UserPublicResponse


class SubscriptionResponse(BaseModel):
    organizer: UserPublicResponse
    created_at: datetime
