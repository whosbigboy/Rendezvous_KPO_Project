"""Постраничная выдача списков: единый конверт ответа.

Каждый списочный эндпоинт принимает `limit` и `offset` и возвращает
`{items, total, limit, offset}`: фронтенд рисует пагинатор по `total`,
а сервер отдаёт только запрошенное окно.
"""

from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """Страница списка: элементы и общее число записей."""

    items: list[T]
    total: int
    limit: int
    offset: int


def paginate(items: list[T], limit: int, offset: int) -> Page[T]:
    return Page(
        items=items[offset : offset + limit],
        total=len(items),
        limit=limit,
        offset=offset,
    )
