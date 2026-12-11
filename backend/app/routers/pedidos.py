from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..deps import DB, UsuarioActual
from ..models import (
    ESTADO_CANCELADO,
    ESTADO_PENDIENTE,
    PRECIO_ESPECIAL,
    ROL_ADMIN,
    Pedido,
    PedidoDetalle,
    Presentacion,
    Tienda,
    Usuario,
)
from ..schemas import ItemIn, PedidoEstadoIn, PedidoIn, PedidoOut, PedidoResumenOut

router = APIRouter(prefix="/pedidos", tags=["pedidos"])

ZONA = ZoneInfo("America/Guatemala")
CENTAVO = Decimal("0.01")


def hoy() -> date:
    return datetime.now(ZONA).date()


def _armar_detalles(db: Session, items: list[ItemIn]) -> tuple[list[PedidoDetalle], Decimal]:
    """Convierte lo que pidió la tienda en líneas con el precio vigente hoy."""
    ids = {item.presentacion_id for item in items}
    presentaciones = {
        p.id: p
        for p in db.scalars(
            select(Presentacion)
            .options(selectinload(Presentacion.producto))
            .where(Presentacion.id.in_(ids))
        ).all()
    }
    detalles: list[PedidoDetalle] = []
    total = Decimal("0")
    for item in items:
        p = presentaciones.get(item.presentacion_id)
        if p is None or not p.activa or not p.producto.activo:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"El producto {item.presentacion_id} no está disponible")
        nombre = f"{p.producto.nombre} ({p.nombre})"
        if p.precio_venta is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{nombre} todavía no tiene precio de venta")
        if item.tipo_precio == PRECIO_ESPECIAL:
            if p.precio_especial is None:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{nombre} no tiene precio especial")
            precio = p.precio_especial
        else:
            precio = p.precio_venta
        subtotal = (precio * item.cantidad).quantize(CENTAVO, rounding=ROUND_HALF_UP)
        total += subtotal
        detalles.append(
            PedidoDetalle(
                presentacion_id=p.id,
                producto_nombre=p.producto.nombre,
                presentacion_nombre=p.nombre,
                cantidad=item.cantidad,
                tipo_precio=item.tipo_precio,
                precio_unitario=precio,
                costo_unitario=p.costo,
                subtotal=subtotal,
            )
        )
    return detalles, total


def _cargar(db: Session, pedido_id: int, usuario: Usuario) -> Pedido:
    pedido = db.scalar(
        select(Pedido)
        .options(selectinload(Pedido.detalles), selectinload(Pedido.tienda), selectinload(Pedido.vendedor))
        .where(Pedido.id == pedido_id)
    )
    if pedido is None or (usuario.rol != ROL_ADMIN and pedido.vendedor_id != usuario.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pedido no encontrado")
    return pedido


def _validar_tienda(db: Session, tienda_id: int) -> None:
    tienda = db.get(Tienda, tienda_id)
    if tienda is None or not tienda.activa:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La tienda no existe o está desactivada")


@router.get("", response_model=list[PedidoResumenOut])
def listar(
    db: DB,
    usuario: UsuarioActual,
    fecha: date | None = None,
    desde: date | None = None,
    hasta: date | None = None,
    tienda_id: int | None = None,
    vendedor_id: int | None = None,
    estado: str | None = None,
):
    consulta = (
        select(Pedido)
        .options(selectinload(Pedido.detalles), selectinload(Pedido.tienda), selectinload(Pedido.vendedor))
        .order_by(Pedido.fecha.desc(), Pedido.id.desc())
    )
    # El vendedor solo ve sus propios pedidos.
    if usuario.rol != ROL_ADMIN:
        consulta = consulta.where(Pedido.vendedor_id == usuario.id)
    elif vendedor_id:
        consulta = consulta.where(Pedido.vendedor_id == vendedor_id)
    if fecha:
        consulta = consulta.where(Pedido.fecha == fecha)
    if desde:
        consulta = consulta.where(Pedido.fecha >= desde)
    if hasta:
        consulta = consulta.where(Pedido.fecha <= hasta)
    if tienda_id:
        consulta = consulta.where(Pedido.tienda_id == tienda_id)
    if estado:
        consulta = consulta.where(Pedido.estado == estado)
    pedidos = db.scalars(consulta.limit(500)).all()
    return [
        PedidoResumenOut(
            id=p.id,
            fecha=p.fecha,
            estado=p.estado,
            pagado=p.pagado,
            total=p.total,
            tienda=p.tienda,
            vendedor=p.vendedor,
            productos=len(p.detalles),
        )
        for p in pedidos
    ]


@router.post("", response_model=PedidoOut, status_code=status.HTTP_201_CREATED)
def crear(datos: PedidoIn, db: DB, usuario: UsuarioActual):
    _validar_tienda(db, datos.tienda_id)
    detalles, total = _armar_detalles(db, datos.items)
    pedido = Pedido(
        tienda_id=datos.tienda_id,
        vendedor_id=usuario.id,
        fecha=datos.fecha or hoy(),
        notas=datos.notas,
        total=total,
        detalles=detalles,
    )
    db.add(pedido)
    db.commit()
    return _cargar(db, pedido.id, usuario)


@router.get("/{pedido_id}", response_model=PedidoOut)
def ver(pedido_id: int, db: DB, usuario: UsuarioActual):
    return _cargar(db, pedido_id, usuario)


@router.put("/{pedido_id}", response_model=PedidoOut)
def modificar(pedido_id: int, datos: PedidoIn, db: DB, usuario: UsuarioActual):
    """Solo se puede modificar mientras el pedido no se haya entregado."""
    pedido = _cargar(db, pedido_id, usuario)
    if pedido.estado != ESTADO_PENDIENTE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Solo se pueden modificar pedidos pendientes")
    _validar_tienda(db, datos.tienda_id)
    detalles, total = _armar_detalles(db, datos.items)
    pedido.tienda_id = datos.tienda_id
    pedido.fecha = datos.fecha or pedido.fecha
    pedido.notas = datos.notas
    pedido.detalles = detalles
    pedido.total = total
    db.commit()
    db.expire_all()
    return _cargar(db, pedido_id, usuario)


@router.patch("/{pedido_id}/estado", response_model=PedidoOut)
def cambiar_estado(pedido_id: int, datos: PedidoEstadoIn, db: DB, usuario: UsuarioActual):
    pedido = _cargar(db, pedido_id, usuario)
    if datos.estado is not None:
        if usuario.rol != ROL_ADMIN and datos.estado != ESTADO_CANCELADO:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo el administrador marca las entregas")
        if usuario.rol != ROL_ADMIN and pedido.estado != ESTADO_PENDIENTE:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Este pedido ya no se puede cancelar")
        pedido.estado = datos.estado
    if datos.pagado is not None:
        if usuario.rol != ROL_ADMIN:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo el administrador registra pagos")
        pedido.pagado = datos.pagado
    db.commit()
    return _cargar(db, pedido_id, usuario)
