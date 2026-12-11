from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from ..deps import DB, Admin
from ..models import Usuario
from ..schemas import UsuarioActualizar, UsuarioCrear, UsuarioOut
from ..security import hash_password

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


@router.get("", response_model=list[UsuarioOut])
def listar(db: DB, _: Admin):
    return db.scalars(select(Usuario).order_by(Usuario.nombre)).all()


@router.post("", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def crear(datos: UsuarioCrear, db: DB, _: Admin):
    nombre_usuario = datos.usuario.strip().lower()
    if db.scalar(select(Usuario).where(Usuario.usuario == nombre_usuario)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese nombre de usuario ya existe")
    usuario = Usuario(
        nombre=datos.nombre.strip(),
        usuario=nombre_usuario,
        password_hash=hash_password(datos.password),
        rol=datos.rol,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return usuario


@router.patch("/{usuario_id}", response_model=UsuarioOut)
def actualizar(usuario_id: int, datos: UsuarioActualizar, db: DB, admin: Admin):
    usuario = db.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
    if usuario.id == admin.id and (datos.activo is False or datos.rol == "vendedor"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No podés desactivarte ni quitarte el rol de administrador")
    if datos.nombre is not None:
        usuario.nombre = datos.nombre.strip()
    if datos.password is not None:
        usuario.password_hash = hash_password(datos.password)
    if datos.rol is not None:
        usuario.rol = datos.rol
    if datos.activo is not None:
        usuario.activo = datos.activo
    db.commit()
    db.refresh(usuario)
    return usuario
