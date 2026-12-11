"""Modelo de datos del sistema de pedidos.

Ideas clave:
- Un producto puede tener varias presentaciones (fardo, unidad, libra...).
  Cada presentación tiene su costo, su precio normal y, opcionalmente,
  un precio especial (por ejemplo, el papel a Q125 o Q120).
- El detalle de cada pedido guarda el precio y el costo del momento,
  así un cambio de precio no altera pedidos ni ganancias anteriores.
- Cada cambio de precio queda en el historial.
"""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

Dinero = Numeric(12, 2)

ROL_ADMIN = "admin"
ROL_VENDEDOR = "vendedor"

ESTADO_PENDIENTE = "pendiente"
ESTADO_ENTREGADO = "entregado"
ESTADO_CANCELADO = "cancelado"
ESTADOS = (ESTADO_PENDIENTE, ESTADO_ENTREGADO, ESTADO_CANCELADO)

PRECIO_NORMAL = "normal"
PRECIO_ESPECIAL = "especial"


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120))
    usuario: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    rol: Mapped[str] = mapped_column(String(20), default=ROL_VENDEDOR)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Tienda(Base):
    __tablename__ = "tiendas"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(150), index=True)
    propietario: Mapped[str | None] = mapped_column(String(150))
    telefono: Mapped[str | None] = mapped_column(String(30))
    direccion: Mapped[str | None] = mapped_column(String(250))
    ruta: Mapped[str | None] = mapped_column(String(80))
    notas: Mapped[str | None] = mapped_column(Text)
    activa: Mapped[bool] = mapped_column(Boolean, default=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Categoria(Base):
    __tablename__ = "categorias"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True)
    orden: Mapped[int] = mapped_column(Integer, default=0)


class Producto(Base):
    __tablename__ = "productos"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(150), index=True)
    marca: Mapped[str | None] = mapped_column(String(100))
    categoria_id: Mapped[int | None] = mapped_column(ForeignKey("categorias.id"))
    nota: Mapped[str | None] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)

    categoria: Mapped[Categoria | None] = relationship()
    presentaciones: Mapped[list["Presentacion"]] = relationship(
        back_populates="producto",
        cascade="all, delete-orphan",
        order_by="Presentacion.id",
    )


class Presentacion(Base):
    __tablename__ = "presentaciones"

    id: Mapped[int] = mapped_column(primary_key=True)
    producto_id: Mapped[int] = mapped_column(ForeignKey("productos.id"), index=True)
    nombre: Mapped[str] = mapped_column(String(80))
    # Unidades que trae (6 botellas por fardo, 30 bolsas, 1 si es unidad).
    unidades: Mapped[int | None] = mapped_column(Integer)
    costo: Mapped[Decimal | None] = mapped_column(Dinero)
    precio_venta: Mapped[Decimal | None] = mapped_column(Dinero)
    precio_especial: Mapped[Decimal | None] = mapped_column(Dinero)
    activa: Mapped[bool] = mapped_column(Boolean, default=True)

    producto: Mapped[Producto] = relationship(back_populates="presentaciones")


class HistorialPrecio(Base):
    __tablename__ = "historial_precios"

    id: Mapped[int] = mapped_column(primary_key=True)
    presentacion_id: Mapped[int] = mapped_column(ForeignKey("presentaciones.id"), index=True)
    costo: Mapped[Decimal | None] = mapped_column(Dinero)
    precio_venta: Mapped[Decimal | None] = mapped_column(Dinero)
    precio_especial: Mapped[Decimal | None] = mapped_column(Dinero)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"))
    cambiado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Pedido(Base):
    __tablename__ = "pedidos"

    id: Mapped[int] = mapped_column(primary_key=True)
    tienda_id: Mapped[int] = mapped_column(ForeignKey("tiendas.id"), index=True)
    vendedor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"), index=True)
    fecha: Mapped[date] = mapped_column(Date, index=True)
    estado: Mapped[str] = mapped_column(String(20), default=ESTADO_PENDIENTE)
    pagado: Mapped[bool] = mapped_column(Boolean, default=False)
    total: Mapped[Decimal] = mapped_column(Dinero, default=Decimal("0"))
    notas: Mapped[str | None] = mapped_column(Text)
    creado_en: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    actualizado_en: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    tienda: Mapped[Tienda] = relationship()
    vendedor: Mapped[Usuario] = relationship()
    detalles: Mapped[list["PedidoDetalle"]] = relationship(
        back_populates="pedido",
        cascade="all, delete-orphan",
        order_by="PedidoDetalle.id",
    )


class PedidoDetalle(Base):
    __tablename__ = "pedido_detalles"

    id: Mapped[int] = mapped_column(primary_key=True)
    pedido_id: Mapped[int] = mapped_column(ForeignKey("pedidos.id"), index=True)
    presentacion_id: Mapped[int] = mapped_column(ForeignKey("presentaciones.id"))
    # Copia de los nombres y precios al momento del pedido.
    producto_nombre: Mapped[str] = mapped_column(String(150))
    presentacion_nombre: Mapped[str] = mapped_column(String(80))
    cantidad: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    tipo_precio: Mapped[str] = mapped_column(String(10), default=PRECIO_NORMAL)
    precio_unitario: Mapped[Decimal] = mapped_column(Dinero)
    costo_unitario: Mapped[Decimal | None] = mapped_column(Dinero)
    subtotal: Mapped[Decimal] = mapped_column(Dinero)

    pedido: Mapped[Pedido] = relationship(back_populates="detalles")
    presentacion: Mapped[Presentacion] = relationship()
