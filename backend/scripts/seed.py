"""Crea las tablas y carga los datos iniciales.

Uso (desde la carpeta backend):
    python -m scripts.seed                 # tablas + catálogo + usuario admin
    python -m scripts.seed --demo          # además, un vendedor y tiendas de prueba

El usuario admin se toma de ADMIN_USUARIO / ADMIN_PASSWORD (o del .env).
"""

import argparse
import csv
import os
from decimal import Decimal
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine
from app.models import ROL_ADMIN, ROL_VENDEDOR, Categoria, HistorialPrecio, Presentacion, Producto, Tienda, Usuario
from app.security import hash_password

CATALOGO = Path(__file__).resolve().parent.parent / "data" / "catalogo.csv"

TIENDAS_DEMO = [
    ("Tienda Sandrito", "Ruta 1"),
    ("Tienda La Bendición", "Ruta 1"),
    ("Tienda El Esfuerzo", "Ruta 2"),
    ("Abarrotería San José", "Ruta 2"),
]


def _decimal(valor: str) -> Decimal | None:
    valor = (valor or "").strip()
    return Decimal(valor) if valor else None


def cargar_catalogo(db: Session, archivo: Path = CATALOGO) -> int:
    if db.scalar(select(func.count(Producto.id))):
        print("El catálogo ya tiene productos; no se vuelve a cargar.")
        return 0
    categorias: dict[str, Categoria] = {}
    total = 0
    with archivo.open(encoding="utf-8") as f:
        for fila in csv.DictReader(f, delimiter=";"):
            nombre_cat = fila["categoria"].strip()
            if nombre_cat not in categorias:
                categorias[nombre_cat] = Categoria(nombre=nombre_cat, orden=len(categorias))
                db.add(categorias[nombre_cat])
            presentacion = Presentacion(
                nombre=fila["presentacion"].strip(),
                unidades=int(fila["unidades"]) if fila["unidades"].strip() else None,
                costo=_decimal(fila["costo"]),
                precio_venta=_decimal(fila["venta"]),
                precio_especial=_decimal(fila["venta_especial"]),
            )
            db.add(
                Producto(
                    nombre=fila["producto"].strip(),
                    marca=fila["marca"].strip() or None,
                    categoria=categorias[nombre_cat],
                    nota=fila["nota"].strip() or None,
                    presentaciones=[presentacion],
                )
            )
            total += 1
    db.flush()
    for p in db.scalars(select(Presentacion)).all():
        db.add(
            HistorialPrecio(
                presentacion_id=p.id, costo=p.costo, precio_venta=p.precio_venta, precio_especial=p.precio_especial
            )
        )
    return total


def crear_usuario(db: Session, nombre: str, usuario: str, password: str, rol: str) -> bool:
    if db.scalar(select(Usuario).where(Usuario.usuario == usuario)):
        return False
    db.add(Usuario(nombre=nombre, usuario=usuario, password_hash=hash_password(password), rol=rol))
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--demo", action="store_true", help="agrega un vendedor y tiendas de prueba")
    args = parser.parse_args()

    Base.metadata.create_all(engine)
    admin_usuario = os.getenv("ADMIN_USUARIO", "admin").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "admin123")

    with SessionLocal() as db:
        productos = cargar_catalogo(db)
        if crear_usuario(db, "Hugo García", admin_usuario, admin_password, ROL_ADMIN):
            print(f"Usuario administrador creado: {admin_usuario}")
            if admin_password == "admin123":
                print("  ¡Cambiá la contraseña por defecto (admin123) antes de usar el sistema en serio!")
        if args.demo:
            if crear_usuario(db, "Vendedor de prueba", "vendedor", "vendedor123", ROL_VENDEDOR):
                print("Vendedor de prueba creado: vendedor / vendedor123")
            if not db.scalar(select(func.count(Tienda.id))):
                db.add_all(Tienda(nombre=n, ruta=r) for n, r in TIENDAS_DEMO)
                print(f"{len(TIENDAS_DEMO)} tiendas de prueba creadas")
        db.commit()
        print(f"Productos cargados: {productos}")


if __name__ == "__main__":
    main()
