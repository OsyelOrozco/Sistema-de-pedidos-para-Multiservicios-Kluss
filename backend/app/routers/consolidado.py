"""El consolidado reemplaza la "hoja en sucio" de Hugo: suma lo que pidieron
todas las tiendas para saber cuánto comprar y preparar para la entrega."""

from collections import defaultdict
from datetime import date
from decimal import Decimal

from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..deps import DB, Admin
from ..models import ESTADO_CANCELADO, Pedido, PedidoDetalle, Presentacion, Producto
from ..schemas import ConsolidadoOut, LineaConsolidado, TiendaCantidad
from .pedidos import hoy

router = APIRouter(prefix="/consolidado", tags=["consolidado"])


@router.get("", response_model=ConsolidadoOut)
def consolidado(db: DB, _: Admin, fecha: date | None = None, vendedor_id: int | None = None):
    fecha = fecha or hoy()
    consulta = (
        select(Pedido)
        .options(
            selectinload(Pedido.tienda),
            selectinload(Pedido.detalles)
            .selectinload(PedidoDetalle.presentacion)
            .selectinload(Presentacion.producto)
            .selectinload(Producto.categoria),
        )
        .where(Pedido.fecha == fecha, Pedido.estado != ESTADO_CANCELADO)
    )
    if vendedor_id:
        consulta = consulta.where(Pedido.vendedor_id == vendedor_id)
    pedidos = db.scalars(consulta).all()

    lineas: dict[int, dict] = {}
    por_tienda: dict[int, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    venta_total = Decimal("0")
    costo_total = Decimal("0")
    sin_costo: set[int] = set()

    for pedido in pedidos:
        for d in pedido.detalles:
            p = d.presentacion
            linea = lineas.setdefault(
                d.presentacion_id,
                {
                    "presentacion_id": d.presentacion_id,
                    "producto": d.producto_nombre,
                    "presentacion": d.presentacion_nombre,
                    "categoria": p.producto.categoria.nombre if p.producto.categoria else None,
                    "cantidad": Decimal("0"),
                    "unidades_por_presentacion": p.unidades,
                    "costo_total": Decimal("0"),
                    "venta_total": Decimal("0"),
                    "costo_completo": True,
                },
            )
            linea["cantidad"] += d.cantidad
            linea["venta_total"] += d.subtotal
            venta_total += d.subtotal
            if d.costo_unitario is None:
                linea["costo_completo"] = False
                sin_costo.add(d.presentacion_id)
            else:
                costo = d.costo_unitario * d.cantidad
                linea["costo_total"] += costo
                costo_total += costo
            por_tienda[d.presentacion_id][pedido.tienda.nombre] += d.cantidad

    resultado = []
    for pid, l in sorted(lineas.items(), key=lambda kv: (kv[1]["categoria"] or "", kv[1]["producto"])):
        unidades = l["unidades_por_presentacion"]
        resultado.append(
            LineaConsolidado(
                presentacion_id=pid,
                producto=l["producto"],
                presentacion=l["presentacion"],
                categoria=l["categoria"],
                cantidad=float(l["cantidad"]),
                unidades_por_presentacion=unidades,
                unidades_totales=float(l["cantidad"] * unidades) if unidades else None,
                costo_total=float(l["costo_total"]) if l["costo_completo"] else None,
                venta_total=float(l["venta_total"]),
                tiendas=[
                    TiendaCantidad(tienda=t, cantidad=float(c)) for t, c in sorted(por_tienda[pid].items())
                ],
            )
        )

    return ConsolidadoOut(
        fecha=fecha,
        pedidos=len(pedidos),
        venta_total=float(venta_total),
        costo_total=float(costo_total),
        ganancia=float(venta_total - costo_total),
        productos_sin_costo=len(sin_costo),
        lineas=resultado,
    )
