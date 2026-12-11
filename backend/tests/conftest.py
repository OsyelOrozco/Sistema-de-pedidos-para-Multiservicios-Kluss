import os

os.environ.setdefault("DATABASE_URL", "sqlite://")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import ROL_ADMIN, ROL_VENDEDOR, Tienda, Usuario
from app.security import hash_password
from scripts.seed import cargar_catalogo


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with Session() as db:
        cargar_catalogo(db)
        db.add_all(
            [
                Usuario(nombre="Hugo", usuario="admin", password_hash=hash_password("admin123"), rol=ROL_ADMIN),
                Usuario(nombre="Vendedor", usuario="vende", password_hash=hash_password("vende123"), rol=ROL_VENDEDOR),
                Usuario(nombre="Otro", usuario="otro", password_hash=hash_password("otro1234"), rol=ROL_VENDEDOR),
                Tienda(nombre="Tienda Sandrito"),
                Tienda(nombre="Tienda La Bendición"),
            ]
        )
        db.commit()
    yield Session
    engine.dispose()


@pytest.fixture()
def client(db_session):
    def _get_db():
        with db_session() as db:
            yield db

    app.dependency_overrides[get_db] = _get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _token(client, usuario, password):
    r = client.post("/api/auth/login", json={"usuario": usuario, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def admin(client):
    return _token(client, "admin", "admin123")


@pytest.fixture()
def vendedor(client):
    return _token(client, "vende", "vende123")


@pytest.fixture()
def otro_vendedor(client):
    return _token(client, "otro", "otro1234")
