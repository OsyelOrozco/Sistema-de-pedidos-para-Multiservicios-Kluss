from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración leída de variables de entorno o del archivo .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://kluss:kluss@localhost:5432/kluss"
    secret_key: str = "cambiar-esta-clave-en-produccion"
    token_minutes: int = 60 * 12
    cors_origins: str = "http://localhost:5173"
    admin_usuario: str = "admin"
    admin_password: str = "admin123"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
