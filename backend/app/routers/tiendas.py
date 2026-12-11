from fastapi import APIRouter, HTTPException, status
from sqlalchemy import or_, select

from ..deps import DB, Admin, UsuarioActual
from ..models import Tienda
from ..schemas import TiendaActualizar, TiendaIn, TiendaOut

router = APIRouter(prefix="/tiendas", tags=["tiendas"])


@router.get("", response_model=list[TiendaOut])
def listar(db: DB, _: UsuarioActual, buscar: str | None = None, incluir_inactivas: bool = False):
    consulta = select(Tienda).order_by(Tienda.nombre)
    if not incluir_inactivas:
        consulta = consulta.where(Tienda.activa.is_(True))
    if buscar:
        patron = f"%{buscar.strip()}%"
        consulta = consulta.where(
            or_(Tienda.nombre.ilike(patron), Tienda.propietario.ilike(patron), Tienda.ruta.ilike(patron))
        )
    return db.scalars(consulta).all()


@router.post("", response_model=TiendaOut, status_code=status.HTTP_201_CREATED)
def crear(datos: TiendaIn, db: DB, _: UsuarioActual):
    # El vendedor también puede registrar tiendas nuevas desde la ruta.
    tienda = Tienda(**datos.model_dump())
    tienda.nombre = tienda.nombre.strip()
    db.add(tienda)
    db.commit()
    db.refresh(tienda)
    return tienda


@router.patch("/{tienda_id}", response_model=TiendaOut)
def actualizar(tienda_id: int, datos: TiendaActualizar, db: DB, _: Admin):
    tienda = db.get(Tienda, tienda_id)
    if tienda is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tienda no encontrada")
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(tienda, campo, valor)
    db.commit()
    db.refresh(tienda)
    return tienda
