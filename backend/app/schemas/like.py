from pydantic import BaseModel


class LikeStateResponse(BaseModel):
    """Состояние лайка после действия: счётчик и отметка текущего пользователя."""

    liked: bool
    like_count: int
