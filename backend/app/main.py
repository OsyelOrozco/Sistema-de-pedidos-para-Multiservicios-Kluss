from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import auth, consolidado, pedidos, productos, tiendas, usuarios

app = FastAPI(
    title="Sistema de pedidos – Multiservicios Kluss",
    version="0.1.0",
    description="API para registrar pedidos por tienda y consolidar lo que hay que comprar y entregar.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for modulo in (auth, usuarios, tiendas, productos, pedidos, consolidado):
    app.include_router(modulo.router, prefix="/api")


@app.get("/api/salud", tags=["salud"])
def salud():
    return {"estado": "ok"}
