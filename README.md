# Proyecto: Sistema Web para la Gestión de Envíos de Artículos en Barinas

## Metodología de desarrollo en V - Rama Descendente (Verificación)

### 1. Análisis de Requisitos (Requirement Gathering)

El sistema debe digitalizar y centralizar el ciclo completo de un envío de artículos en la ciudad de Barinas: desde el registro del paquete por parte del cliente, pasando por la asignación a un repartidor, el seguimiento del trayecto, hasta la confirmación de entrega y la generación de reportes.

Alcance de esta entrega: el objetivo principal de esta primera entrega es el desarrollo del módulo de autenticación y gestión de roles (`accounts`). El núcleo operativo (gestión de envíos) se implementará en entregas posteriores.

Módulos funcionales mínimos:
- Registro y autenticación con roles: Visitante, Cliente, Repartidor y Administrador.
- Gestión de envíos: creación de solicitudes con datos de remitente, destinatario, artículo, peso/dimensiones, direcciones y tipo de servicio.
- Asignación y seguimiento de repartidores: control del trayecto logístico y actualización de estados (pendiente, en tránsito, entregado, cancelado). *Nota: la geolocalización por GPS o el trazado de mapas quedan fuera del alcance.*
- Seguimiento del envío mediante código único de rastreo (accesible incluso para visitantes no autenticados), basado en el historial de estados del paquete.
- Cálculo de tarifas y registro del estado de pago (pendiente, pagado, contra entrega). Las pasarelas de pago quedan fuera del alcance.
- Notificaciones básicas dentro del sistema.
- Panel administrativo y módulo de reportes.

Fuera del alcance: pasarelas de pago en línea, facturación electrónica, reembolsos automáticos, conciliación bancaria automática y rastreo satelital/GPS en tiempo real.

### 2. Análisis del Sistema (System Analysis)

Justificación: la gestión actual en Barinas se realiza de forma manual o con herramientas dispersas (llamadas, WhatsApp, papel, hojas de cálculo), lo que provoca pérdida de información, falta de trazabilidad, errores en la asignación de repartidores, cálculo inconsistente de tarifas y ausencia de reportes confiables. El sistema digitalizará y centralizará la operación, dará transparencia al cliente, optimizará la logística y aportará al desarrollo tecnológico local de Barinas.

Arquitectura cliente-servidor. El backend expone una API REST con Django Rest Framework y, además, vistas renderizadas con plantillas de Django. El frontend con Vite consume la API mediante autenticación JWT. La base de datos es SQLite.

Actores: empresas de mensajería y encomiendas locales, emprendedores y pequeños comercios, clientes finales (remitentes y destinatarios), repartidores/mensajeros, administradores y personal operativo.

### 3. Diseño de Software / Arquitectura (Software Design)

- Backend: Python 3.11 + Django 4.2 (patrón MVC/MVT).
- Frontend: Node.js 22 + Vite (bundler y servidor de desarrollo).
- Base de datos: SQLite.
- Contenedores: Docker Engine + Docker Compose.
- Control de versiones: Git + GitHub.

### 4. Diseño de Módulos (Module Design)

Módulo `accounts` - autenticación y roles (implementado en esta entrega):
- Reutiliza el modelo `User` nativo de Django.
- Roles implementados mediante Grupos de Django: Administrador, Repartidor y Cliente. El Visitante es implícito (usuario no registrado con acceso solo a vistas públicas).
- La migración `accounts/migrations/0001_crear_grupos.py` crea los grupos automáticamente al ejecutar `migrate`.
- El formulario de registro asigna el grupo Cliente por defecto a cada usuario nuevo.
- El superusuario se considera Administrador para el panel personalizado y además conserva acceso al Django Admin.
- Vistas: registro, login, logout, home pública y paneles por rol.
- Decoradores `@login_required` y `requiere_rol` para proteger las vistas según el rol.

Módulo `envios` - núcleo del negocio (implementado en esta entrega mediante API REST):
- Modela Envio, HistorialEstado y Tarifa.
- Incluye creación de envíos, asignación de repartidores, rastreo público por código (basado en el historial de estados del paquete, sin geolocalización GPS), actualización de estados, tarifas y reportes.
- Expone un CRUD con Django Rest Framework, permisos por rol y documentación OpenAPI.

Módulo `core` - configuración central del proyecto (settings y URLs principales).

Módulo `frontend` - SPA con Vite que consume la API REST de Django mediante JWT.

### Equivalencia de roles

La nomenclatura del dominio del proyecto se mantiene y se relaciona con los roles solicitados en la consigna de la siguiente manera:

| Rol solicitado en la consigna | Rol en el proyecto |
|---|---|
| Administrador | Administrador |
| Gestor | Repartidor (rol operativo) |
| Usuario | Cliente |
| Visitante | Visitante (no autenticado) |

### 5. Punto de Inflexión: Codificación (Coding)

A partir de aquí comienza la construcción del código fuente, la dockerización, la configuración de roles y el despliegue del entorno de desarrollo. La primera entrega implementó el módulo `accounts` (registro, inicio de sesión y roles); la segunda entrega implementa el módulo `envios` como API REST con DRF y el frontend Vite que la consume.

## Módulo II - Apps, APIs REST y Frontend (Actividad 2)

Esta sección documenta el contenido de la infografía de la Actividad 2: las Apps de Django, sus endpoints REST, la lógica que contienen y la seguridad aplicada.

### A. Apps, endpoints y seguridad (base para la infografía)

| App | Responsabilidad | Endpoints principales | Seguridad |
|---|---|---|---|
| `accounts` | Registro, autenticación, roles y listado de repartidores. | `/api/auth/...` | Registro/token públicos; perfil autenticado; repartidores solo Admin. |
| `envios` | Núcleo del negocio: envíos, historial, tarifas, rastreo y reportes. | `/api/envios/...`, `/api/tarifas/...`, `/api/reportes/...` | Filtrado por rol, permisos por objeto y rastreo público sin datos personales. |
| `core` | Configuración del proyecto, rutas y documentación de la API. | `/api/schema/`, `/api/docs/` | Documentación pública en desarrollo. |

Endpoints de la API:

| Método | Ruta | Descripción | Permiso |
|---|---|---|---|
| POST | `/api/auth/register/` | Registrar un cliente. | Público |
| POST | `/api/auth/token/` | Obtener `access` y `refresh` (JWT). | Público |
| POST | `/api/auth/token/refresh/` | Renovar el token de acceso. | Público |
| GET | `/api/auth/me/` | Perfil y roles del usuario autenticado. | Autenticado |
| GET | `/api/auth/repartidores/` | Listar repartidores activos. | Administrador |
| GET | `/api/envios/` | Listar envíos (filtrados según el rol). | Autenticado |
| POST | `/api/envios/` | Registrar un envío. | Cliente/Administrador |
| GET | `/api/envios/{id}/` | Detalle de un envío. | Dueño/Repartidor asignado/Admin |
| PUT/PATCH | `/api/envios/{id}/` | Editar un envío. | Dueño/Administrador |
| DELETE | `/api/envios/{id}/` | Eliminar un envío. | Dueño/Administrador |
| GET | `/api/envios/{id}/historial/` | Historial de estados. | Dueño/Repartidor asignado/Admin |
| POST | `/api/envios/{id}/asignar/` | Asignar un repartidor. | Administrador |
| POST | `/api/envios/{id}/estado/` | Cambiar el estado del envío. | Administrador/Repartidor |
| GET | `/api/envios/rastreo/{codigo}/` | Rastreo público por código. | Público |
| GET | `/api/tarifas/` | Listar tarifas. | Autenticado |
| POST/PUT/PATCH/DELETE | `/api/tarifas/...` | Gestionar tarifas. | Administrador |
| GET | `/api/reportes/resumen/` | Resumen operativo del sistema. | Administrador |
| GET | `/api/schema/` | Esquema OpenAPI. | Público |
| GET | `/api/docs/` | Documentación Swagger UI. | Público |

### B. Desarrollo con Django Rest Framework y seguridad

- **Django Rest Framework:** serializers, `ModelViewSet`, router y acciones personalizadas (`asignar`, `estado`, `historial`).
- **Autenticación JWT (SimpleJWT):** `access` de 60 minutos y `refresh` de 7 días. El frontend envía `Authorization: Bearer <access>` y renueva con el refresh.
- **Permisos por rol:** Administrador (todo), Cliente (solo sus envíos), Repartidor (solo los asignados) y Visitante (solo rastreo).
- **Permisos por objeto:** `envios/permissions.py` valida dueño/asignación/administrador.
- **CORS:** `django-cors-headers` habilitado únicamente para `http://localhost:5173` y `http://127.0.0.1:5173`.
- **Historial automático:** cada creación, asignación y cambio de estado registra una entrada en `HistorialEstado`.
- **Cálculo de tarifas:** el costo se calcula como `precio_base + precio_por_kg * peso` según la tarifa activa del tipo de servicio.
- **Documentación de la API:** `drf-spectacular` genera OpenAPI en `/api/schema/` y Swagger en `/api/docs/`.
- **Rastreo público:** expone estado e historial sin datos personales (sin teléfonos ni direcciones).

### C. Frontend con Vite

El frontend (`frontend/`) es una SPA en JavaScript que consume la API:

- `frontend/src/api.js`: cliente HTTP con manejo de JWT (guardado, envío y renovación automática ante un 401).
- `frontend/src/main.js`: vistas de login/registro, rastreo público y paneles por rol (cliente, repartidor y administrador).
- `frontend/src/mapa.js`: selector de direcciones y mapa con Leaflet + OpenStreetMap + Nominatim (sugerencias dentro de Barinas).
- `frontend/src/style.css`: mismo sistema de diseño que el backend (tema Teal + Coral y modo claro/oscuro).
- Cliente: registra envíos (origen/destino con sugerencias y mapa), los lista, consulta su historial y puede cancelar sus envíos pendientes.
- Repartidor: consulta los envíos asignados, actualiza su estado y ve origen/destino en el mapa.
- Administrador: resumen operativo, filtro por estado, asignación de repartidores, gestión de tarifas y mapa del envío.
- Visitante: rastreo público por código sin iniciar sesión.

### Ejemplo de uso con JWT (curl)

```bash
# 1. Obtener los tokens
curl -X POST http://localhost:8000/api/auth/token/ \
  -H "Content-Type: application/json" \
  -d '{"username": "cliente1", "password": "ClaveSegura123"}'

# 2. Consultar el perfil con el access token
curl http://localhost:8000/api/auth/me/ \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# 3. Rastreo público (sin token)
curl http://localhost:8000/api/envios/rastreo/ABCD123456/
```

Para que el costo de los envíos se calcule, debe existir una **tarifa activa** del tipo de servicio (se crea desde `/admin/` o por la API como administrador).

## Puesta en marcha

### Requisitos

- Docker Engine y Docker Compose v2 (`docker compose`).
- Docker Desktop iniciado si usas Windows o macOS.
- Puertos `8000` (Django) y `5173` (Vite) libres.
- No hace falta instalar Python, Node.js ni Django en el equipo host: las dependencias se instalan dentro de los contenedores.

Todos los comandos deben ejecutarse desde la raíz del proyecto, donde se encuentra `docker-compose.yml`.

### 1. Construir y levantar los servicios

```bash
docker compose up --build -d
```

La primera ejecución puede tardar varios minutos porque descarga las imágenes y instala las dependencias. El flag `-d` deja los contenedores en segundo plano para poder ejecutar los comandos siguientes en la misma terminal.

### 2. Verificar que el backend esté listo

```bash
docker compose ps
docker compose logs -f backend
```

Cuando aparezca `Starting development server at http://0.0.0.0:8000/`, puedes salir de los logs con `Ctrl+C`. El backend debe figurar como `Up`.

### 3. Aplicar las migraciones

```bash
docker compose exec backend python manage.py migrate
```

Esto crea las tablas de SQLite y los grupos/roles `Administrador`, `Repartidor` y `Cliente`.

### 4. Crear un superusuario

```bash
docker compose exec backend python manage.py createsuperuser
```

El correo electrónico es opcional. Este usuario puede entrar a Django Admin y también al panel administrativo personalizado.

### 5. Abrir la aplicación

| Recurso | URL |
|---|---|
| Aplicación Django | <http://localhost:8000/> |
| Registro de clientes | <http://localhost:8000/registro/> |
| Inicio de sesión | <http://localhost:8000/login/> |
| Django Admin | <http://localhost:8000/admin/> |
| Panel administrativo propio | <http://localhost:8000/admin-panel/> |
| Panel Cliente | <http://localhost:8000/cliente/> |
| Panel Repartidor | <http://localhost:8000/repartidor/> |
| API REST (raíz) | <http://localhost:8000/api/> |
| Documentación Swagger | <http://localhost:8000/api/docs/> |
| Esquema OpenAPI | <http://localhost:8000/api/schema/> |
| Frontend Vite (SPA) | <http://localhost:5173/> |

Los paneles `/cliente/`, `/repartidor/` y `/admin-panel/` requieren sesión y el rol correspondiente. El frontend de Vite (<http://localhost:5173/>) consume la API REST y ofrece inicio de sesión, paneles por rol y rastreo público.

### 6. Verificación rápida

1. Abrir <http://localhost:8000/> y confirmar que se muestra la página pública.
2. Registrarse en `/registro/` y comprobar que la cuenta queda creada como Cliente y que el panel Cliente es accesible.
3. Iniciar sesión con el superusuario en `/admin/` y confirmar el acceso a usuarios, grupos y permisos.
4. Crear o asignar un usuario al grupo `Repartidor` y probar `/repartidor/`.

### 7. Detener el proyecto

```bash
docker compose down
```

Este comando detiene y elimina los contenedores, pero conserva `backend/db.sqlite3` y los datos. Para volver a iniciar:

```bash
docker compose up -d
```

### Datos y persistencia

`backend/db.sqlite3` no se versiona. En una instalación limpia, `migrate` crea la base de datos y los roles del sistema. Si eliminas ese archivo, deberás ejecutar `migrate` y `createsuperuser` nuevamente.

## Roles de prueba

- **Cliente:** se asigna automáticamente al registrarse en `/registro/`.
- **Administrador:** se obtiene con el superusuario o asignando el grupo `Administrador` a un usuario desde Django Admin.
- **Repartidor:** se asigna desde Django Admin, en la sección de usuarios, agregando el grupo `Repartidor`.
- **Visitante:** no requiere cuenta; solo accede a la home pública y al registro/login.

Para probar un rol, entra a <http://localhost:8000/admin/>, abre el usuario y añade el grupo correspondiente en la sección de permisos/grupos.

## Problemas comunes

- **El puerto 8000 o 5173 está ocupado:** detén el proceso que los usa o cambia los puertos en `docker-compose.yml` y vuelve a levantar con `docker compose up -d`.
- **`migrate` falla porque el backend aún no está listo:** espera unos segundos, revisa `docker compose logs -f backend` y vuelve a ejecutar el comando.
- **No se ve la aplicación desde otra máquina de la red:** agrega la IP correspondiente a `ALLOWED_HOSTS` en `backend/core/settings.py` y reinicia el backend.

## Cumplimiento de las actividades B.1-B.8

| Actividad | Evidencia |
|---|---|
| B.1. Stack de desarrollo | Python 3.11, Django 4.2, Node.js 22, Vite y Docker definidos en `backend/Dockerfile`, `frontend/Dockerfile` y `docker-compose.yml`. |
| B.2. Entorno virtual con Docker | Servicios `backend` y `frontend` en `docker-compose.yml`. |
| B.3. Repositorio en GitHub | Se gestiona por separado; no forma parte de los cambios de código de esta entrega. |
| B.4. Django y librerías | `backend/requirements.txt` con `Django==4.2.30`. |
| B.5. Backend estructurado | Proyecto `core` y aplicación `accounts` dentro de `backend/`. |
| B.6. App de registro e inicio de sesión | `backend/accounts/` con vistas, formularios, URLs y plantillas de registro, login y logout. |
| B.7. Django Admin configurado | `backend/accounts/admin.py` con administración personalizada de usuarios y grupos/roles. |
| B.8. Vistas por roles | Home público, paneles de Cliente, Repartidor y Administrador, protegidos con `@login_required` y `requiere_rol`. |

## Cumplimiento de las actividades de la Actividad 2 (A, B, C)

| Actividad | Evidencia |
|---|---|
| A. Infografía de Apps y APIs | Contenido textual en la sección "Módulo II - Apps, APIs REST y Frontend": Apps, endpoints, métodos, seguridad y documentación. La infografía gráfica se entrega aparte. |
| B. Apps desarrolladas con DRF | `backend/envios/` (modelos, serializers, permisos, vistas, rutas, admin, migración) y `backend/accounts/api_views.py`, `api_urls.py` y `serializers.py`. |
| B. Seguridad de la API | Autenticación JWT, permisos por rol y por objeto, CORS restringido al frontend y rastreo público sin datos personales. |
| B. Documentación de la API | `drf-spectacular` con `/api/schema/` (OpenAPI) y `/api/docs/` (Swagger). |
| C. Frontend Vite | `frontend/src/api.js`, `frontend/src/main.js` y `frontend/src/style.css` consumen la API y reutilizan el sistema de diseño del backend. |
| Código debidamente comentado | Docstrings y comentarios en español en modelos, serializers, vistas, permisos, rutas, admin y en todo el frontend. |
