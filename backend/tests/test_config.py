import pytest

from app.core.config import DEFAULT_SECRET_KEY, Settings

pytestmark = pytest.mark.unit


def test_production_requires_a_unique_secret() -> None:
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        Settings(environment="production", secret_key=DEFAULT_SECRET_KEY)


def test_development_accepts_the_default_secret() -> None:
    config = Settings(environment="development", secret_key=DEFAULT_SECRET_KEY)

    assert config.secret_key == DEFAULT_SECRET_KEY


def test_production_accepts_a_custom_secret() -> None:
    config = Settings(environment="production", secret_key="a-very-long-unique-secret")

    assert config.secret_key == "a-very-long-unique-secret"
