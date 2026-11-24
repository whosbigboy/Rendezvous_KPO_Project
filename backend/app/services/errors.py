"""Исключения предметной области и их HTTP-коды.

Сервисы не знают про FastAPI, поэтому коды ответов заданы на уровне классов
и используются одним обработчиком в контроллерах.
"""


class DomainError(Exception):
    status_code = 409


class NotFoundError(DomainError):
    status_code = 404


class ConflictError(DomainError):
    status_code = 409


class AccessDeniedError(DomainError):
    status_code = 403


class UnauthorizedError(DomainError):
    status_code = 401


class ValidationError(DomainError):
    status_code = 422
