# Sistema de pedidos · Multiservicios Kluss

Sistema web para la distribuidora de Hugo García. El vendedor toma los pedidos de las tiendas desde el celular y el propietario ve, en un solo lugar, todo lo que hay que comprar y entregar. Reemplaza los cuadernos y la "hoja en sucio".

## Qué hace (fase 1)

| Módulo | Vendedor | Administrador |
| --- | --- | --- |
| Inicio de sesión con usuario y contraseña | ✓ | ✓ |
| Tomar pedidos por tienda, con búsqueda de productos y total al momento | ✓ | ✓ |
| Precio normal o precio especial (por ejemplo, papel a Q125 o Q120) | ✓ | ✓ |
| Comprobante imprimible en 2 copias (tienda y distribuidora) | ✓ | ✓ |
| Modificar o cancelar pedidos pendientes | Solo los suyos | Todos |
| Registrar tiendas | ✓ | ✓ (y desactivarlas) |
| Consolidado del día: cuánto comprar de cada producto, de qué tienda viene, costo, venta y ganancia | | ✓ |
| Marcar pedidos como entregados y pagados | | ✓ |
| Cambiar costos y precios (queda historial; los pedidos anteriores no cambian) | | ✓ |
| Crear productos, vendedores y contraseñas | | ✓ |

El vendedor nunca ve los costos ni las ganancias.

## Tecnologías

- **Backend:** Python 3.12+, FastAPI, SQLAlchemy 2, PostgreSQL, autenticación con JWT.
- **Frontend:** React 19, Vite, Tailwind CSS 4, React Router.

## Estructura

```
backend/
  app/
    main.py            # aplicación FastAPI
    models.py          # tablas de la base de datos
    schemas.py         # validación de entradas y salidas
    routers/           # auth, usuarios, tiendas, productos, pedidos, consolidado
  data/catalogo.csv    # catálogo inicial (precios que mandó Hugo)
  scripts/seed.py      # crea tablas, catálogo y usuarios iniciales
  tests/               # pruebas automáticas
frontend/
  src/pages/           # pantallas: pedido, pedidos, comprobante, consolidado, productos, tiendas, usuarios
docker-compose.yml     # PostgreSQL para desarrollo
```

## Cómo correrlo en tu computadora

### 1. Base de datos

Con Docker:

```bash
docker compose up -d
```

O con PostgreSQL instalado, creá un usuario y una base de datos `kluss` con contraseña `kluss`.

**Para probar sin instalar nada:** en `backend/.env` cambiá la línea de la base de datos por `DATABASE_URL=sqlite:///./kluss.db`. Se crea un archivo `kluss.db` dentro de `backend`. Sirve para probar en tu computadora; para el sistema real de Hugo se usa PostgreSQL.

### 2. Backend

En Windows (cmd):

```bat
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -m scripts.seed --demo
uvicorn app.main:app --reload --reload-dir app
```

En Linux o macOS:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python -m scripts.seed --demo
uvicorn app.main:app --reload --reload-dir app
```

Antes del `seed`, abrí `.env` y poné tu contraseña de administrador en `ADMIN_PASSWORD`. El `seed` crea las tablas, carga el catálogo, el usuario administrador y, con `--demo`, un vendedor y tiendas de prueba. Necesitás Python 3.11 o más nuevo.

La documentación interactiva de la API queda en <http://localhost:8000/docs>.

### 3. Frontend

En otra terminal (el backend tiene que seguir corriendo):

```bash
cd frontend
npm install
npm run dev
```

Abrí <http://localhost:5173>. Con `--demo` quedan estos usuarios:

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| El de `ADMIN_USUARIO` (por defecto `admin`) | La de `ADMIN_PASSWORD` | Administrador |
| `vendedor` | `vendedor123` | Vendedor |

Cambiá esas contraseñas antes de usar el sistema con datos reales.

### Pruebas

```bash
cd backend
pytest
```

## Decisiones de diseño

- **Presentaciones:** cada producto tiene una o más presentaciones (fardo, caja, unidad, libra) con sus unidades, costo, precio normal y precio especial opcional. El consolidado usa las unidades para mostrar, por ejemplo, "4 fardos = 24 unidades".
- **Precio congelado en cada pedido:** el detalle guarda el precio y el costo del momento. Si Hugo sube un precio, los pedidos ya tomados y las ganancias de días anteriores no cambian.
- **Historial de precios:** cada cambio de costo o precio queda registrado con la fecha y quién lo hizo.
- **Búsqueda en el teléfono:** el catálogo se descarga una vez y se filtra en el celular, sin importar tildes ni mayúsculas.
- **Productos sin precio:** se cargan, pero el vendedor no los ve hasta que el administrador les pone precio. En *Productos* hay un filtro para ver los que faltan.

## Pendientes y siguientes fases

- Control de envases retornables por tienda (Coca-Cola de vidrio).
- Compras por proveedor (por ejemplo, azúcar en bodega o en la tiendona) y gastos, para la ganancia real.
- Rutas por día y asignación de tiendas a cada vendedor.
- Modo sin conexión (PWA) e impresora térmica Bluetooth, si se confirma que se imprime en ruta.
- Migraciones de base de datos con Alembic antes de pasar a producción.
- Despliegue en un servidor con HTTPS.
