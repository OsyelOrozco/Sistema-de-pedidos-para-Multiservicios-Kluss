from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from ..deps import DB, UsuarioActual
from ..models import Usuario
from ..schemas import LoginIn, TokenOut, UsuarioOut
from ..security import crear_token, verificar_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenOut)
def login(datos: LoginIn, db: DB):
    usuario = db.scalar(select(Usuario).where(Usuario.usuario == datos.usuario.strip().lower()))
    if usuario is None or not usuario.activo or not verificar_password(datos.password, usuario.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Usuario o contraseña incorrectos")
    return TokenOut(access_token=crear_token(usuario.id, usuario.rol), usuario=UsuarioOut.model_validate(usuario))


@router.get("/me", response_model=UsuarioOut)
def yo(usuario: UsuarioActual):
    return usuario
