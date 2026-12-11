from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from .config import settings

ALGORITMO = "HS256"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verificar_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        return False


def crear_token(usuario_id: int, rol: str) -> str:
    expira = datetime.now(UTC) + timedelta(minutes=settings.token_minutes)
    datos = {"sub": str(usuario_id), "rol": rol, "exp": expira}
    return jwt.encode(datos, settings.secret_key, algorithm=ALGORITMO)


def leer_token(token: str) -> int | None:
    try:
        datos = jwt.decode(token, settings.secret_key, algorithms=[ALGORITMO])
        return int(datos["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
