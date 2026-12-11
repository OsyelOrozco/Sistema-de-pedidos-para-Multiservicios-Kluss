from datetime import date


def _buscar(client, headers, texto):
    r = client.get("/api/productos", params={"buscar": texto}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def _presentacion(client, headers, texto):
    productos = _buscar(client, headers, texto)
    assert productos, f"no se encontró {texto}"
    return productos[0]["presentaciones"][0]


def _tienda_id(client, headers, nombre="Sandrito"):
    r = client.get("/api/tiendas", params={"buscar": nombre}, headers=headers)
    return r.json()[0]["id"]


# ---------- autenticación ----------


def test_login_incorrecto(client):
    r = client.post("/api/auth/login", json={"usuario": "admin", "password": "mala"})
    assert r.status_code == 401


def test_sin_token_no_entra(client):
    assert client.get("/api/productos").status_code == 401


def test_vendedor_no_administra_usuarios(client, vendedor):
    assert client.get("/api/usuarios", headers=vendedor).status_code == 403


# ---------- catálogo ----------


def test_vendedor_no_ve_costos_ni_productos_sin_precio(client, vendedor, admin):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    assert coca["precio_venta"] == 102
    assert coca["costo"] is None
    assert _buscar(client, vendedor, "Rica manzana") == []
    # El administrador sí ve el producto sin precio y los costos.
    rica = _presentacion(client, admin, "Rica manzana")
    assert rica["precio_venta"] is None
    assert _presentacion(client, admin, "Coca-Cola 2.5")["costo"] == 94


def test_busqueda_por_varias_palabras(client, vendedor):
    nombres = [p["nombre"] for p in _buscar(client, vendedor, "aceite patrona galón")]
    assert "Aceite Patrona galón" in nombres
    assert "Aceite Patrona 1/2 galón" in nombres


def test_cambio_de_precio_queda_en_historial(client, admin):
    p = _presentacion(client, admin, "Coca-Cola lata")
    r = client.patch(f"/api/presentaciones/{p['id']}", json={"precio_venta": 120}, headers=admin)
    assert r.status_code == 200 and r.json()["precio_venta"] == 120
    historial = client.get(f"/api/presentaciones/{p['id']}/historial", headers=admin).json()
    assert [h["precio_venta"] for h in historial[:2]] == [120, 118]


def test_vendedor_no_cambia_precios(client, vendedor):
    p = _presentacion(client, vendedor, "Coca-Cola lata")
    r = client.patch(f"/api/presentaciones/{p['id']}", json={"precio_venta": 1}, headers=vendedor)
    assert r.status_code == 403


# ---------- pedidos ----------


def test_pedido_calcula_total_y_guarda_precio_del_momento(client, vendedor, admin):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    maseca = _presentacion(client, vendedor, "Maseca 2 lb")
    pedido = {
        "tienda_id": _tienda_id(client, vendedor),
        "items": [
            {"presentacion_id": coca["id"], "cantidad": 2},
            {"presentacion_id": maseca["id"], "cantidad": 1},
        ],
    }
    r = client.post("/api/pedidos", json=pedido, headers=vendedor)
    assert r.status_code == 201, r.text
    creado = r.json()
    assert creado["total"] == 2 * 102 + 105
    assert creado["estado"] == "pendiente"

    # Hugo sube el precio después: el pedido ya hecho no cambia.
    client.patch(f"/api/presentaciones/{coca['id']}", json={"precio_venta": 110}, headers=admin)
    otra_vez = client.get(f"/api/pedidos/{creado['id']}", headers=vendedor).json()
    assert otra_vez["total"] == 309
    assert otra_vez["detalles"][0]["precio_unitario"] == 102


def test_precio_especial(client, vendedor):
    papel = _presentacion(client, vendedor, "Nube Blanca 1000")
    assert papel["precio_especial"] == 120
    r = client.post(
        "/api/pedidos",
        json={
            "tienda_id": _tienda_id(client, vendedor),
            "items": [{"presentacion_id": papel["id"], "cantidad": 2, "tipo_precio": "especial"}],
        },
        headers=vendedor,
    )
    assert r.status_code == 201, r.text
    assert r.json()["total"] == 240


def test_no_se_puede_usar_precio_especial_inexistente(client, vendedor):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    r = client.post(
        "/api/pedidos",
        json={
            "tienda_id": _tienda_id(client, vendedor),
            "items": [{"presentacion_id": coca["id"], "cantidad": 1, "tipo_precio": "especial"}],
        },
        headers=vendedor,
    )
    assert r.status_code == 400


def test_no_se_puede_pedir_producto_sin_precio(client, vendedor, admin):
    rica = _presentacion(client, admin, "Rica manzana")
    r = client.post(
        "/api/pedidos",
        json={"tienda_id": _tienda_id(client, vendedor), "items": [{"presentacion_id": rica["id"], "cantidad": 1}]},
        headers=vendedor,
    )
    assert r.status_code == 400


def test_cantidad_debe_ser_positiva(client, vendedor):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    r = client.post(
        "/api/pedidos",
        json={"tienda_id": _tienda_id(client, vendedor), "items": [{"presentacion_id": coca["id"], "cantidad": 0}]},
        headers=vendedor,
    )
    assert r.status_code == 422


def test_vendedor_solo_ve_sus_pedidos(client, vendedor, otro_vendedor):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    r = client.post(
        "/api/pedidos",
        json={"tienda_id": _tienda_id(client, vendedor), "items": [{"presentacion_id": coca["id"], "cantidad": 1}]},
        headers=vendedor,
    )
    pedido_id = r.json()["id"]
    assert client.get("/api/pedidos", headers=otro_vendedor).json() == []
    assert client.get(f"/api/pedidos/{pedido_id}", headers=otro_vendedor).status_code == 404


def test_modificar_solo_pendientes(client, vendedor, admin):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    tienda = _tienda_id(client, vendedor)
    pedido = client.post(
        "/api/pedidos",
        json={"tienda_id": tienda, "items": [{"presentacion_id": coca["id"], "cantidad": 1}]},
        headers=vendedor,
    ).json()
    r = client.put(
        f"/api/pedidos/{pedido['id']}",
        json={"tienda_id": tienda, "items": [{"presentacion_id": coca["id"], "cantidad": 3}]},
        headers=vendedor,
    )
    assert r.status_code == 200 and r.json()["total"] == 306 and len(r.json()["detalles"]) == 1

    client.patch(f"/api/pedidos/{pedido['id']}/estado", json={"estado": "entregado", "pagado": True}, headers=admin)
    r = client.put(
        f"/api/pedidos/{pedido['id']}",
        json={"tienda_id": tienda, "items": [{"presentacion_id": coca["id"], "cantidad": 5}]},
        headers=vendedor,
    )
    assert r.status_code == 400


def test_vendedor_no_marca_entregas_ni_pagos(client, vendedor):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    pedido = client.post(
        "/api/pedidos",
        json={"tienda_id": _tienda_id(client, vendedor), "items": [{"presentacion_id": coca["id"], "cantidad": 1}]},
        headers=vendedor,
    ).json()
    url = f"/api/pedidos/{pedido['id']}/estado"
    assert client.patch(url, json={"estado": "entregado"}, headers=vendedor).status_code == 403
    assert client.patch(url, json={"pagado": True}, headers=vendedor).status_code == 403
    assert client.patch(url, json={"estado": "cancelado"}, headers=vendedor).status_code == 200


# ---------- consolidado ----------


def test_consolidado_suma_todas_las_tiendas(client, vendedor, admin):
    coca = _presentacion(client, vendedor, "Coca-Cola 2.5")
    azucar = _presentacion(client, vendedor, "Azúcar blanca 1 lb")
    sandrito = _tienda_id(client, vendedor, "Sandrito")
    bendicion = _tienda_id(client, vendedor, "Bendición")
    hoy = date.today().isoformat()
    for tienda, cocas in ((sandrito, 2), (bendicion, 3)):
        client.post(
            "/api/pedidos",
            json={
                "tienda_id": tienda,
                "fecha": hoy,
                "items": [
                    {"presentacion_id": coca["id"], "cantidad": cocas},
                    {"presentacion_id": azucar["id"], "cantidad": 1},
                ],
            },
            headers=vendedor,
        )
    # Un pedido cancelado no cuenta.
    cancelado = client.post(
        "/api/pedidos",
        json={"tienda_id": sandrito, "fecha": hoy, "items": [{"presentacion_id": coca["id"], "cantidad": 10}]},
        headers=vendedor,
    ).json()
    client.patch(f"/api/pedidos/{cancelado['id']}/estado", json={"estado": "cancelado"}, headers=vendedor)

    r = client.get("/api/consolidado", params={"fecha": hoy}, headers=admin)
    assert r.status_code == 200, r.text
    c = r.json()
    assert c["pedidos"] == 2
    lineas = {l["producto"]: l for l in c["lineas"]}
    linea_coca = lineas["Coca-Cola 2.5 L Yumbo"]
    assert linea_coca["cantidad"] == 5
    assert linea_coca["unidades_totales"] == 30  # 5 fardos de 6
    assert linea_coca["costo_total"] == 5 * 94
    assert {t["tienda"]: t["cantidad"] for t in linea_coca["tiendas"]} == {
        "Tienda Sandrito": 2,
        "Tienda La Bendición": 3,
    }
    assert lineas["Azúcar blanca 1 lb"]["cantidad"] == 2
    assert c["venta_total"] == 5 * 102 + 2 * 130
    assert round(c["ganancia"], 2) == round(5 * (102 - 94) + 2 * (130 - 123.90), 2)


def test_consolidado_es_solo_para_admin(client, vendedor):
    assert client.get("/api/consolidado", headers=vendedor).status_code == 403


# ---------- tiendas y usuarios ----------


def test_vendedor_puede_registrar_tienda_pero_no_editarla(client, vendedor):
    r = client.post("/api/tiendas", json={"nombre": "Tienda Nueva", "ruta": "Ruta 3"}, headers=vendedor)
    assert r.status_code == 201
    assert client.patch(f"/api/tiendas/{r.json()['id']}", json={"activa": False}, headers=vendedor).status_code == 403


def test_admin_crea_vendedor_y_este_puede_entrar(client, admin):
    r = client.post(
        "/api/usuarios",
        json={"nombre": "Segundo vendedor", "usuario": "Vendedor2", "password": "secreto1"},
        headers=admin,
    )
    assert r.status_code == 201 and r.json()["usuario"] == "vendedor2"
    assert client.post("/api/auth/login", json={"usuario": "vendedor2", "password": "secreto1"}).status_code == 200


def test_usuario_desactivado_no_entra(client, admin):
    usuarios = client.get("/api/usuarios", headers=admin).json()
    otro = next(u for u in usuarios if u["usuario"] == "otro")
    client.patch(f"/api/usuarios/{otro['id']}", json={"activo": False}, headers=admin)
    assert client.post("/api/auth/login", json={"usuario": "otro", "password": "otro1234"}).status_code == 401
