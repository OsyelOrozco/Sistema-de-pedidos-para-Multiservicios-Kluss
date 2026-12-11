from fastapi import APIRouter, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from ..deps import DB, Admin, UsuarioActual
from ..models import ROL_ADMIN, Categoria, HistorialPrecio, Presentacion, Producto, Usuario
from ..schemas import (
    CategoriaOut,
    HistorialOut,
    PresentacionActualizar,
    PresentacionIn,
    PresentacionOut,
    ProductoActualizar,
    ProductoIn,
    ProductoOut,
)

router = APIRouter(tags=["catálogo"])

CAMPOS_PRECIO = ("costo", "precio_venta", "precio_especial")


def _salida(producto: Producto, usuario: Usuario) -> ProductoOut:
    """El vendedor no ve costos ni presentaciones sin precio o desactivadas."""
    salida = ProductoOut.model_validate(producto)
    if usuario.rol != ROL_ADMIN:
        salida.presentaciones = [p for p in salida.presentaciones if p.activa and p.precio_venta is not None]
        for p in salida.presentaciones:
            p.costo = None
    return salida


def _registrar_historial(db, presentacion: Presentacion, usuario: Usuario) -> None:
    db.add(
        HistorialPrecio(
            presentacion_id=presentacion.id,
            costo=presentacion.costo,
            precio_venta=presentacion.precio_venta,
            precio_especial=presentacion.precio_especial,
            usuario_id=usuario.id,
        )
    )


def _cargar(db, producto_id: int) -> Producto:
    producto = db.scalar(
        select(Producto)
        .options(selectinload(Producto.presentaciones), selectinload(Producto.categoria))
        .where(Producto.id == producto_id)
    )
    if producto is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Producto no encontrado")
    return producto


@router.get("/categorias", response_model=list[CategoriaOut])
def categorias(db: DB, _: UsuarioActual):
    return db.scalars(select(Categoria).order_by(Categoria.orden, Categoria.nombre)).all()


@router.get("/productos", response_model=list[ProductoOut])
def listar(
    db: DB,
    usuario: UsuarioActual,
    buscar: str | None = None,
    categoria_id: int | None = None,
    incluir_inactivos: bool = False,
):
    consulta = (
        select(Producto)
        .options(selectinload(Producto.presentaciones), selectinload(Producto.categoria))
        .order_by(Producto.categoria_id, Producto.nombre)
    )
    if not (incluir_inactivos and usuario.rol == ROL_ADMIN):
        consulta = consulta.where(Producto.activo.is_(True))
    if categoria_id:
        consulta = consulta.where(Producto.categoria_id == categoria_id)
    if buscar:
        for palabra in buscar.split():
            patron = f"%{palabra}%"
            consulta = consulta.where(or_(Producto.nombre.ilike(patron), Producto.marca.ilike(patron)))
    salida = [_salida(p, usuario) for p in db.scalars(consulta).all()]
    if usuario.rol != ROL_ADMIN:
        salida = [p for p in salida if p.presentaciones]
    return salida


@router.post("/productos", response_model=ProductoOut, status_code=status.HTTP_201_CREATED)
def crear(datos: ProductoIn, db: DB, admin: Admin):
    producto = Producto(
        nombre=datos.nombre.strip(),
        marca=datos.marca,
        categoria_id=datos.categoria_id,
        nota=datos.nota,
        presentaciones=[Presentacion(**p.model_dump()) for p in datos.presentaciones],
    )
    db.add(producto)
    db.flush()
    for presentacion in producto.presentaciones:
        _registrar_historial(db, presentacion, admin)
    db.commit()
    return _salida(_cargar(db, producto.id), admin)


@router.patch("/productos/{producto_id}", response_model=ProductoOut)
def actualizar(producto_id: int, datos: ProductoActualizar, db: DB, admin: Admin):
    producto = _cargar(db, producto_id)
    for campo, valor in datos.model_dump(exclude_unset=True).items():
        setattr(producto, campo, valor)
    db.commit()
    return _salida(_cargar(db, producto_id), admin)


@router.post(
    "/productos/{producto_id}/presentaciones",
    response_model=PresentacionOut,
    status_code=status.HTTP_201_CREATED,
)
def agregar_presentacion(producto_id: int, datos: PresentacionIn, db: DB, admin: Admin):
    _cargar(db, producto_id)
    presentacion = Presentacion(producto_id=producto_id, **datos.model_dump())
    db.add(presentacion)
    db.flush()
    _registrar_historial(db, presentacion, admin)
    db.commit()
    db.refresh(presentacion)
    return presentacion


@router.patch("/presentaciones/{presentacion_id}", response_model=PresentacionOut)
def actualizar_presentacion(presentacion_id: int, datos: PresentacionActualizar, db: DB, admin: Admin):
    """Cambiar precios aquí no afecta pedidos ya hechos: cada pedido guarda su precio."""
    presentacion = db.get(Presentacion, presentacion_id)
    if presentacion is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Presentación no encontrada")
    cambios = datos.model_dump(exclude_unset=True)
    precio_cambio = any(
        campo in cambios and cambios[campo] != getattr(presentacion, campo) for campo in CAMPOS_PRECIO
    )
    for campo, valor in cambios.items():
        setattr(presentacion, campo, valor)
    if precio_cambio:
        _registrar_historial(db, presentacion, admin)
    db.commit()
    db.refresh(presentacion)
    return presentacion


@router.get("/presentaciones/{presentacion_id}/historial", response_model=list[HistorialOut])
def historial(presentacion_id: int, db: DB, _: Admin):
    return db.scalars(
        select(HistorialPrecio)
        .where(HistorialPrecio.presentacion_id == presentacion_id)
        .order_by(HistorialPrecio.cambiado_en.desc(), HistorialPrecio.id.desc())
    ).all()
