from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer

# Los montos salen como número en el JSON (no como texto).
Monto = Annotated[Decimal, PlainSerializer(lambda v: float(v), return_type=float)]
MontoOpcional = Annotated[
    Decimal | None,
    PlainSerializer(lambda v: None if v is None else float(v), return_type=float | None),
]

Rol = Literal["admin", "vendedor"]
Estado = Literal["pendiente", "entregado", "cancelado"]
TipoPrecio = Literal["normal", "especial"]


class Base(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Autenticación y usuarios ----------


class LoginIn(BaseModel):
    usuario: str
    password: str


class UsuarioOut(Base):
    id: int
    nombre: str
    usuario: str
    rol: Rol
    activo: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioOut


class UsuarioCrear(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    usuario: str = Field(min_length=3, max_length=60)
    password: str = Field(min_length=6)
    rol: Rol = "vendedor"


class UsuarioActualizar(BaseModel):
    nombre: str | None = None
    password: str | None = Field(default=None, min_length=6)
    rol: Rol | None = None
    activo: bool | None = None


# ---------- Tiendas ----------


class TiendaIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    propietario: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    ruta: str | None = None
    notas: str | None = None


class TiendaActualizar(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=150)
    propietario: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    ruta: str | None = None
    notas: str | None = None
    activa: bool | None = None


class TiendaOut(Base):
    id: int
    nombre: str
    propietario: str | None
    telefono: str | None
    direccion: str | None
    ruta: str | None
    notas: str | None
    activa: bool


# ---------- Catálogo ----------


class CategoriaOut(Base):
    id: int
    nombre: str


class PresentacionIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=80)
    unidades: int | None = Field(default=None, gt=0)
    costo: Decimal | None = Field(default=None, ge=0)
    precio_venta: Decimal | None = Field(default=None, ge=0)
    precio_especial: Decimal | None = Field(default=None, ge=0)


class PresentacionActualizar(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=80)
    unidades: int | None = Field(default=None, gt=0)
    costo: Decimal | None = Field(default=None, ge=0)
    precio_venta: Decimal | None = Field(default=None, ge=0)
    precio_especial: Decimal | None = Field(default=None, ge=0)
    activa: bool | None = None


class PresentacionOut(Base):
    id: int
    nombre: str
    unidades: int | None
    costo: MontoOpcional = None
    precio_venta: MontoOpcional
    precio_especial: MontoOpcional
    activa: bool


class ProductoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    marca: str | None = None
    categoria_id: int | None = None
    nota: str | None = None
    presentaciones: list[PresentacionIn] = Field(min_length=1)


class ProductoActualizar(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=150)
    marca: str | None = None
    categoria_id: int | None = None
    nota: str | None = None
    activo: bool | None = None


class ProductoOut(Base):
    id: int
    nombre: str
    marca: str | None
    categoria_id: int | None
    categoria: CategoriaOut | None
    nota: str | None
    activo: bool
    presentaciones: list[PresentacionOut]


class HistorialOut(Base):
    id: int
    costo: MontoOpcional
    precio_venta: MontoOpcional
    precio_especial: MontoOpcional
    cambiado_en: datetime


# ---------- Pedidos ----------


class ItemIn(BaseModel):
    presentacion_id: int
    cantidad: Decimal = Field(gt=0, le=100000)
    tipo_precio: TipoPrecio = "normal"


class PedidoIn(BaseModel):
    tienda_id: int
    fecha: date | None = None
    notas: str | None = None
    items: list[ItemIn] = Field(min_length=1)


class PedidoEstadoIn(BaseModel):
    estado: Estado | None = None
    pagado: bool | None = None


class DetalleOut(Base):
    id: int
    presentacion_id: int
    producto_nombre: str
    presentacion_nombre: str
    cantidad: Monto
    tipo_precio: TipoPrecio
    precio_unitario: Monto
    subtotal: Monto


class TiendaResumen(Base):
    id: int
    nombre: str


class VendedorResumen(Base):
    id: int
    nombre: str


class PedidoOut(Base):
    id: int
    fecha: date
    estado: Estado
    pagado: bool
    total: Monto
    notas: str | None
    creado_en: datetime
    tienda: TiendaResumen
    vendedor: VendedorResumen
    detalles: list[DetalleOut]


class PedidoResumenOut(Base):
    id: int
    fecha: date
    estado: Estado
    pagado: bool
    total: Monto
    tienda: TiendaResumen
    vendedor: VendedorResumen
    productos: int


# ---------- Consolidado ----------


class TiendaCantidad(BaseModel):
    tienda: str
    cantidad: float


class LineaConsolidado(BaseModel):
    presentacion_id: int
    producto: str
    presentacion: str
    categoria: str | None
    cantidad: float
    unidades_por_presentacion: int | None
    unidades_totales: float | None
    costo_total: float | None
    venta_total: float
    tiendas: list[TiendaCantidad]


class ConsolidadoOut(BaseModel):
    fecha: date
    pedidos: int
    venta_total: float
    costo_total: float
    ganancia: float
    productos_sin_costo: int
    lineas: list[LineaConsolidado]
