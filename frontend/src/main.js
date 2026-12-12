// Punto de entrada del frontend SGAB (SPA con JavaScript).
// Consume la API REST de Django mediante JWT y reutiliza el sistema de
// diseño del backend (tema Teal + Coral, modo claro/oscuro y componentes).

import './style.css'
import api, { getUsuario } from './api.js'
import { crearMapaLectura, crearSelectorMapa, destruirMapas } from './mapa.js'

// Elemento raíz de la aplicación.
const app = document.querySelector('#app')

// Estado en memoria del frontend.
const state = {
  user: getUsuario(),
  filtroEstado: '',
  repartidores: [],
  // Controla si el formulario de registro de envíos está visible.
  mostrarFormEnvio: false,
  // Borrador del formulario de envío para no perder datos al re-renderizar.
  nuevoEnvioDraft: null,
}

// Catálogos usados en los formularios y filtros.
const ESTADOS = [
  ['pendiente', 'Pendiente'],
  ['en_transito', 'En tránsito'],
  ['entregado', 'Entregado'],
  ['cancelado', 'Cancelado'],
]
const TIPOS = [
  ['estandar', 'Estándar'],
  ['express', 'Express'],
  ['fragil', 'Frágil'],
  ['documento', 'Documento'],
]
const PAGOS = [
  ['pendiente', 'Pendiente'],
  ['pagado', 'Pagado'],
  ['contra_entrega', 'Contra entrega'],
]

// ---------------------------------------------------------------------------
// Utilidades generales
// ---------------------------------------------------------------------------
function escapar(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function opciones(lista, seleccionado = '') {
  return lista
    .map(
      ([valor, texto]) =>
        `<option value="${valor}"${valor === seleccionado ? ' selected' : ''}>${escapar(texto)}</option>`,
    )
    .join('')
}

function formatearFecha(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('es-VE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch (error) {
    return iso
  }
}

const CLASES_ESTADO = {
  pendiente: 'badge-pendiente',
  en_transito: 'badge-en_transito',
  entregado: 'badge-entregado',
  cancelado: 'badge-cancelado',
}

function badgeEstado(estado, display) {
  const clase = CLASES_ESTADO[estado] || 'badge-repartidor'
  return `<span class="badge ${clase}">${escapar(display || estado)}</span>`
}

function mensaje(texto, tipo = 'info') {
  const contenedor = document.querySelector('#mensaje-global')
  if (!contenedor) return
  contenedor.innerHTML = texto
    ? `<div class="alert alert-${tipo}">${escapar(texto)}</div>`
    : ''
}

// ---------------------------------------------------------------------------
// Tema claro / oscuro (misma lógica que el backend)
// ---------------------------------------------------------------------------
const TEMA_KEY = 'sgab-theme'

function aplicarTema(tema) {
  document.documentElement.setAttribute('data-theme', tema)
  const boton = document.querySelector('#theme-toggle')
  if (boton) {
    boton.textContent = tema === 'dark' ? '☀️' : '🌙'
    boton.setAttribute(
      'aria-label',
      tema === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
    )
  }
}

function iniciarTema() {
  const guardado = localStorage.getItem(TEMA_KEY)
  const prefiereOscuro = window.matchMedia('(prefers-color-scheme: dark)').matches
  aplicarTema(guardado || (prefiereOscuro ? 'dark' : 'light'))
}

function alternarTema() {
  const actual = document.documentElement.getAttribute('data-theme')
  const nuevo = actual === 'dark' ? 'light' : 'dark'
  localStorage.setItem(TEMA_KEY, nuevo)
  aplicarTema(nuevo)
}

// ---------------------------------------------------------------------------
// Estructura base (navbar + contenido + footer)
// ---------------------------------------------------------------------------
function navUsuario() {
  const nombre = state.user.first_name || state.user.username
  return `
    <a href="#" data-nav="home">Inicio</a>
    <a href="#" data-nav="rastreo">Rastreo</a>
    <button type="button" class="link-button" data-accion="logout">Cerrar sesión</button>
    <span class="nav-user">Hola, ${escapar(nombre)}</span>
  `
}

function navVisitante() {
  return `
    <a href="#" data-nav="login">Iniciar sesión</a>
    <a href="#" data-nav="registro">Registrarse</a>
    <a href="#" data-nav="rastreo">Rastreo</a>
  `
}

function renderShell(contenido) {
  // Limpia mapas previos antes de reemplazar el DOM.
  destruirMapas()
  app.innerHTML = `
    <nav class="navbar">
      <div class="nav-container">
        <a href="#" class="brand" data-nav="home">SGAB - Envíos Barinas</a>
        <button id="theme-toggle" class="theme-toggle" type="button" aria-label="Cambiar tema">🌙</button>
        <div class="nav-links">${state.user ? navUsuario() : navVisitante()}</div>
      </div>
    </nav>
    <main class="container">
      <div id="mensaje-global"></div>
      ${contenido}
    </main>
    <footer class="footer">
      <p>&copy; 2026 SGAB - Sistema de Gestión de Envíos de Artículos en Barinas</p>
    </footer>
  `
  // Se reaplica el tema porque el botón se vuelve a crear en cada render.
  aplicarTema(document.documentElement.getAttribute('data-theme') || 'light')
}

// ---------------------------------------------------------------------------
// Vista de autenticación (login / registro)
// ---------------------------------------------------------------------------
function renderAuth(modo = 'login') {
  const esLogin = modo === 'login'

  const cuerpo = esLogin
    ? `
      <div class="form-group">
        <label for="username">Usuario</label>
        <input id="username" name="username" type="text" required autocomplete="username">
      </div>
      <div class="form-group">
        <label for="password">Contraseña</label>
        <input id="password" name="password" type="password" required autocomplete="current-password">
      </div>
    `
    : `
      <div class="form-group">
        <label for="username">Nombre de usuario</label>
        <input id="username" name="username" type="text" required autocomplete="username">
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label for="first_name">Nombres</label>
          <input id="first_name" name="first_name" type="text" required>
        </div>
        <div class="form-group">
          <label for="last_name">Apellidos</label>
          <input id="last_name" name="last_name" type="text" required>
        </div>
      </div>
      <div class="form-group">
        <label for="email">Correo electrónico</label>
        <input id="email" name="email" type="email">
      </div>
      <div class="form-group">
        <label for="password">Contraseña</label>
        <input id="password" name="password" type="password" required autocomplete="new-password">
      </div>
      <div class="form-group">
        <label for="password2">Confirmar contraseña</label>
        <input id="password2" name="password2" type="password" required autocomplete="new-password">
      </div>
    `

  renderShell(`
    <div class="card ${esLogin ? 'card-auth' : 'card-register'}">
      <div class="card-header">
        <h2>${esLogin ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
        <p>${esLogin ? 'Accede con tu usuario y contraseña.' : 'Regístrate para gestionar tus envíos.'}</p>
      </div>
      <form data-form="${esLogin ? 'login' : 'registro'}">
        ${cuerpo}
        <button class="btn btn-primary btn-block" type="submit">${esLogin ? 'Entrar' : 'Registrarme'}</button>
      </form>
      <p class="auth-link">
        ${
          esLogin
            ? '¿No tienes cuenta? <a href="#" data-nav="registro">Regístrate</a>'
            : '¿Ya tienes cuenta? <a href="#" data-nav="login">Inicia sesión</a>'
        }
      </p>
    </div>
  `)
}

// ---------------------------------------------------------------------------
// Vista de rastreo público
// ---------------------------------------------------------------------------
function renderRastreo() {
  renderShell(`
    <section class="panel-hero">
      <span class="badge badge-repartidor">Rastreo público</span>
      <h1>Sigue tu envío</h1>
      <p>Ingresa el código de rastreo para consultar su estado e historial.</p>
    </section>
    <div class="card">
      <div class="card-header">
        <h2>Consulta por código</h2>
        <p>No necesitas iniciar sesión para usar el rastreo.</p>
      </div>
      <form data-form="rastreo">
        <div class="form-group">
          <label for="codigo">Código de rastreo</label>
          <input id="codigo" name="codigo" type="text" placeholder="Ej.: A1B2C3D4E5" required>
        </div>
        <button class="btn btn-primary" type="submit">Rastrear</button>
      </form>
      <div id="rastreo-resultado"></div>
    </div>
  `)
}

function renderRastreoResultado(envio) {
  const contenedor = document.querySelector('#rastreo-resultado')
  if (!contenedor) return

  const historial = (envio.historial || [])
    .map(
      (h) => `
        <li>
          <span class="historial-estado">${escapar(h.estado_display)}</span>
          <span class="historial-fecha">${formatearFecha(h.fecha)}</span>
          ${h.comentario ? `<span class="historial-comentario">${escapar(h.comentario)}</span>` : ''}
        </li>
      `,
    )
    .join('')

  contenedor.innerHTML = `
    <div class="rastreo-resultado">
      <div class="envio-head">
        <span class="envio-code">${escapar(envio.codigo_rastreo)}</span>
        ${badgeEstado(envio.estado, envio.estado_display)}
      </div>
      <p class="text-secondary">Tipo de servicio: ${escapar(envio.tipo_servicio_display)}</p>
      <details class="envio-historial" open>
        <summary>Historial de estados</summary>
        <ul>${historial || '<li>Sin registros aún.</li>'}</ul>
      </details>
    </div>
  `
}

// ---------------------------------------------------------------------------
// Dashboard por rol
// ---------------------------------------------------------------------------
function rolesUsuario() {
  return state.user?.roles || []
}

function esAdmin() {
  return Boolean(state.user?.is_superuser) || rolesUsuario().includes('Administrador')
}

function esRepartidor() {
  return rolesUsuario().includes('Repartidor')
}

function esCliente() {
  return rolesUsuario().includes('Cliente')
}

function bloqueResumen(resumen) {
  const porEstado = resumen.por_estado || {}
  return `
    <section class="summary-grid">
      <div class="stat"><span class="stat-value">${resumen.total_envios}</span><span class="stat-label">Envíos totales</span></div>
      <div class="stat"><span class="stat-value">${porEstado.pendiente || 0}</span><span class="stat-label">Pendientes</span></div>
      <div class="stat"><span class="stat-value">${porEstado.en_transito || 0}</span><span class="stat-label">En tránsito</span></div>
      <div class="stat"><span class="stat-value">${porEstado.entregado || 0}</span><span class="stat-label">Entregados</span></div>
      <div class="stat"><span class="stat-value">Bs. ${resumen.ingresos_pagados}</span><span class="stat-label">Ingresos pagados</span></div>
    </section>
  `
}

function campoDireccion(nombre, etiqueta, borrador) {
  const texto = escapar(borrador?.[nombre] || '')
  const lat = escapar(borrador?.[`${nombre.replace('direccion_', '')}_lat`] || '')
  const lng = escapar(borrador?.[`${nombre.replace('direccion_', '')}_lng`] || '')
  return `
    <div class="form-group">
      <label for="${nombre}">${etiqueta}</label>
      <input id="${nombre}" name="${nombre}" type="text" required autocomplete="off"
        placeholder="Busca una dirección en Barinas" value="${texto}">
      <input type="hidden" name="${nombre.replace('direccion_', '')}_lat" id="${nombre}_lat" value="${lat}">
      <input type="hidden" name="${nombre.replace('direccion_', '')}_lng" id="${nombre}_lng" value="${lng}">
      <ul class="sugerencias-lista" id="${nombre}-sugerencias"></ul>
      <p class="mapa-ayuda" id="${nombre}-estado">Escribe para ver sugerencias o haz clic en el mapa.</p>
      <div class="mapa-envio" id="${nombre}-mapa"></div>
    </div>
  `
}

function bloqueNuevoEnvio() {
  const d = state.nuevoEnvioDraft || {}
  const formulario = `
      <form data-form="nuevo-envio">
        <div class="grid-2">
          <div class="form-group"><label>Remitente</label><input name="remitente_nombre" type="text" required value="${escapar(d.remitente_nombre || '')}"></div>
          <div class="form-group"><label>Teléfono del remitente</label><input name="remitente_telefono" type="tel" value="${escapar(d.remitente_telefono || '')}"></div>
          <div class="form-group"><label>Destinatario</label><input name="destinatario_nombre" type="text" required value="${escapar(d.destinatario_nombre || '')}"></div>
          <div class="form-group"><label>Teléfono del destinatario</label><input name="destinatario_telefono" type="tel" value="${escapar(d.destinatario_telefono || '')}"></div>
        </div>
        <div class="form-group">
          <label>Artículo</label>
          <input name="articulo" type="text" required placeholder="Descripción del artículo" value="${escapar(d.articulo || '')}">
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Peso (kg)</label><input name="peso_kg" type="number" min="0.01" step="0.01" value="${escapar(d.peso_kg || '1.00')}" required></div>
          <div class="form-group"><label>Dimensiones</label><input name="dimensiones" type="text" placeholder="Ej.: 30x20x10 cm" value="${escapar(d.dimensiones || '')}"></div>
        </div>
        <div class="grid-2">
          ${campoDireccion('direccion_origen', 'Dirección de origen', d)}
          ${campoDireccion('direccion_destino', 'Dirección de destino', d)}
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Tipo de servicio</label><select name="tipo_servicio">${opciones(TIPOS, d.tipo_servicio || '')}</select></div>
          <div class="form-group"><label>Estado de pago</label><select name="estado_pago">${opciones(PAGOS, d.estado_pago || '')}</select></div>
        </div>
        <button class="btn btn-primary" type="submit">Registrar envío</button>
      </form>
  `

  return `
    <section class="card">
      <div class="card-header card-header-row">
        <div>
          <h2>Registrar envío</h2>
          <p>Completa los datos del paquete, remitente y destinatario.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-accion="toggle-nuevo-envio">
          ${state.mostrarFormEnvio ? 'Ocultar formulario' : 'Nuevo envío'}
        </button>
      </div>
      ${state.mostrarFormEnvio ? formulario : ''}
    </section>
  `
}

function repartidoresDisponibles(envio) {
  return (state.repartidores || [])
    .map((rep) => {
      const seleccionado = envio.repartidor && envio.repartidor.id === rep.id
      return `<option value="${rep.id}"${seleccionado ? ' selected' : ''}>${escapar(rep.username)}</option>`
    })
    .join('')
}

function tarjetaEnvio(envio, { admin, repartidor, cliente }) {
  const historial = (envio.historial || [])
    .map(
      (h) => `
        <li>
          <span class="historial-estado">${escapar(h.estado_display)}</span>
          <span class="historial-fecha">${formatearFecha(h.fecha)}</span>
          ${h.comentario ? `<span class="historial-comentario">${escapar(h.comentario)}</span>` : ''}
        </li>
      `,
    )
    .join('')

  let acciones = ''
  if (admin || repartidor) {
    acciones += `
      <div class="estado-form">
        <select id="estado-${envio.id}">${opciones(ESTADOS, envio.estado)}</select>
        <input id="comentario-${envio.id}" type="text" placeholder="Comentario (opcional)">
        <button type="button" class="btn btn-primary" data-accion="actualizar-estado" data-id="${envio.id}">Actualizar estado</button>
      </div>
    `
  }
  if (admin) {
    acciones += `
      <div class="estado-form">
        <select id="repartidor-${envio.id}">
          <option value="">Selecciona repartidor</option>
          ${repartidoresDisponibles(envio)}
        </select>
        <button type="button" class="btn btn-secondary" data-accion="asignar" data-id="${envio.id}">Asignar</button>
      </div>
      <div class="estado-form">
        <select id="pago-${envio.id}">${opciones(PAGOS, envio.estado_pago)}</select>
        <button type="button" class="btn btn-secondary" data-accion="actualizar-pago" data-id="${envio.id}">Actualizar pago</button>
      </div>
    `
  }
  if (cliente && envio.estado === 'pendiente') {
    acciones += `<div class="envio-actions-row"><button type="button" class="btn btn-secondary" data-accion="cancelar-envio" data-id="${envio.id}">Cancelar envío</button></div>`
  }

  if (admin) {
    acciones += `<div class="envio-actions-row"><button type="button" class="btn btn-secondary" data-accion="eliminar-envio" data-id="${envio.id}">Eliminar</button></div>`
  }

  const tieneCoords =
    (envio.origen_lat && envio.origen_lng) || (envio.destino_lat && envio.destino_lng)

  const bloqueMapa = `
      <details class="envio-historial envio-mapa-detalle" data-mapa-id="${envio.id}">
        <summary>Ver mapa</summary>
        <div class="mapa-leyenda">
          <span><i class="mapa-dot" style="--dot:#0f766e"></i>Origen</span>
          <span><i class="mapa-dot" style="--dot:#f9735b"></i>Destino</span>
        </div>
        <p class="mapa-direcciones"><strong>Origen:</strong> ${escapar(envio.direccion_origen || '-')}</p>
        <p class="mapa-direcciones"><strong>Destino:</strong> ${escapar(envio.direccion_destino || '-')}</p>
        ${tieneCoords ? `<div class="mapa-envio" id="mapa-envio-${envio.id}"></div>` : '<p class="mapa-ayuda">Sin ubicación en mapa para este envío.</p>'}
      </details>
  `

  return `
    <article class="envio-card">
      <div class="envio-head">
        <span class="envio-code">${escapar(envio.codigo_rastreo)}</span>
        ${badgeEstado(envio.estado, envio.estado_display)}
      </div>
      <p class="envio-dest">Para: <strong>${escapar(envio.destinatario_nombre)}</strong></p>
      <dl class="envio-meta">
        <div><dt>Tipo</dt><dd>${escapar(envio.tipo_servicio_display)}</dd></div>
        <div><dt>Pago</dt><dd>${escapar(envio.estado_pago_display)}</dd></div>
        <div><dt>Costo</dt><dd>${envio.costo ? `Bs. ${escapar(envio.costo)}` : 'Por calcular'}</dd></div>
        <div><dt>Repartidor</dt><dd>${envio.repartidor ? escapar(envio.repartidor.username) : 'Sin asignar'}</dd></div>
      </dl>
      ${bloqueMapa}
      <details class="envio-historial">
        <summary>Historial de estados</summary>
        <ul>${historial || '<li>Sin registros aún.</li>'}</ul>
      </details>
      ${acciones ? `<div class="envio-actions">${acciones}</div>` : ''}
    </article>
  `
}

function bloqueEnvios(envios, { admin, repartidor, cliente }) {
  const titulo = admin ? 'Todos los envíos' : repartidor ? 'Envíos asignados' : 'Mis envíos'
  const subtitulo = admin
    ? `${envios.length} envío(s) encontrado(s).`
    : repartidor
      ? 'Estos son los envíos que tienes asignados.'
      : 'Aquí puedes consultar y gestionar tus envíos.'

  const filtros = admin
    ? `
      <div class="filtro-bar">
        <label for="filtro-estado">Filtrar por estado</label>
        <select id="filtro-estado">${opciones([['', 'Todos'], ...ESTADOS], state.filtroEstado)}</select>
        <button type="button" class="btn btn-secondary" data-accion="filtrar">Filtrar</button>
      </div>
    `
    : ''

  const tarjetas = envios.length
    ? envios
        .map((envio) => tarjetaEnvio(envio, { admin, repartidor, cliente }))
        .join('')
    : ''

  const vacio = state.filtroEstado
    ? '<div class="empty-state"><p class="empty-state-text">Sin resultados</p><p>No hay envíos para este filtro. <button type="button" class="link-button" data-accion="limpiar-filtro">Ver todos</button></p></div>'
    : `<div class="empty-state"><p class="empty-state-text">Sin envíos</p><p>No hay envíos para mostrar todavía.</p></div>`

  return `
    <section class="card">
      <div class="card-header">
        <h2>${titulo}</h2>
        <p>${subtitulo}</p>
      </div>
      ${filtros}
      <div class="envios-lista">
        ${envios.length ? tarjetas : vacio}
      </div>
    </section>
  `
}

function bloqueTarifas(tarifas) {
  const filas = tarifas
    .map(
      (t) => `
        <tr>
          <td>${escapar(t.tipo_servicio_display)}</td>
          <td>Bs. ${escapar(t.precio_base)}</td>
          <td>Bs. ${escapar(t.precio_por_kg)}</td>
          <td>${t.activo ? 'Sí' : 'No'}</td>
          <td><button type="button" class="btn btn-secondary btn-sm" data-accion="eliminar-tarifa" data-id="${t.id}">Eliminar</button></td>
        </tr>
      `,
    )
    .join('')

  return `
    <section class="card">
      <div class="card-header">
        <h2>Tarifas</h2>
        <p>Configura el precio base y por kilogramo de cada tipo de servicio.</p>
      </div>
      <form data-form="nueva-tarifa">
        <div class="grid-2">
          <div class="form-group"><label>Tipo de servicio</label><select name="tipo_servicio">${opciones(TIPOS)}</select></div>
          <div class="form-group"><label>Precio base (Bs.)</label><input name="precio_base" type="number" min="0" step="0.01" value="0.00" required></div>
          <div class="form-group"><label>Precio por kg (Bs.)</label><input name="precio_por_kg" type="number" min="0" step="0.01" value="0.00" required></div>
        </div>
        <button class="btn btn-primary" type="submit">Guardar tarifa</button>
      </form>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Tipo</th><th>Precio base</th><th>Por kg</th><th>Activa</th><th></th></tr>
          </thead>
          <tbody>${filas || '<tr><td colspan="5">Sin tarifas registradas.</td></tr>'}</tbody>
        </table>
      </div>
    </section>
  `
}

async function mostrarDashboard() {
  if (!state.user) {
    renderAuth('login')
    return
  }

  const admin = esAdmin()
  const repartidor = esRepartidor()
  const cliente = esCliente()

  let envios = []
  let tarifas = []
  let repartidores = []
  let resumen = null

  try {
    envios = await api.envios(
      state.filtroEstado ? { estado: state.filtroEstado } : {},
    )
    if (admin) {
      ;[tarifas, repartidores, resumen] = await Promise.all([
        api.tarifas(),
        api.repartidores(),
        api.resumen(),
      ])
    }
  } catch (error) {
    manejarError(error)
    return
  }

  state.repartidores = repartidores

  const rol = admin
    ? 'Administrador'
    : repartidor
      ? 'Repartidor'
      : cliente
        ? 'Cliente'
        : 'Usuario'
  const claseBadge = admin
    ? 'badge-admin'
    : repartidor
      ? 'badge-repartidor'
      : 'badge-cliente'

  const descripcion = admin
    ? 'Supervisa envíos, tarifas y asignaciones del sistema.'
    : repartidor
      ? 'Consulta los envíos asignados y actualiza su estado.'
      : 'Registra y sigue el estado de tus envíos.'

  let contenido = `
    <section class="panel-hero">
      <span class="badge ${claseBadge}">${rol}</span>
      <h1>Panel del ${rol}</h1>
      <p>${descripcion}</p>
      <span class="panel-status">Entrega 2 · APIs REST y frontend</span>
    </section>
  `

  if (admin && resumen) contenido += bloqueResumen(resumen)
  if (cliente) contenido += bloqueNuevoEnvio()
  contenido += bloqueEnvios(envios, { admin, repartidor, cliente })
  if (admin) contenido += bloqueTarifas(tarifas)

  renderShell(contenido)
  inicializarMapas(envios)
}

// ---------------------------------------------------------------------------
// Mapas (inicialización tras renderizar el dashboard)
// ---------------------------------------------------------------------------
function leerBorradorEnvio() {
  const form = document.querySelector('form[data-form="nuevo-envio"]')
  if (!form) return
  state.nuevoEnvioDraft = Object.fromEntries(new FormData(form).entries())
}

function inicializarMapas(envios) {
  // Destruye instancias previas de Leaflet antes de crear nuevas.
  destruirMapas()

  // Selector de origen/destino en el formulario de registro.
  const form = document.querySelector('form[data-form="nuevo-envio"]')
  if (form) {
    ;[
      { prefijo: 'direccion_origen' },
      { prefijo: 'direccion_destino' },
    ].forEach(({ prefijo }) => {
      crearSelectorMapa({
        input: document.querySelector(`#${prefijo}`),
        latInput: document.querySelector(`#${prefijo}_lat`),
        lngInput: document.querySelector(`#${prefijo}_lng`),
        sugerencias: document.querySelector(`#${prefijo}-sugerencias`),
        mapaContenedor: document.querySelector(`#${prefijo}-mapa`),
        estado: document.querySelector(`#${prefijo}-estado`),
      })
    })
    // Guarda borrador al escribir para conservarlo entre re-renders.
    form.addEventListener('input', leerBorradorEnvio)
  }

  // Mapas de solo lectura en cada tarjeta (se inicializan al abrir el detalle).
  document.querySelectorAll('[data-mapa-id]').forEach((detalle) => {
    const id = Number(detalle.dataset.mapaId)
    const envio = envios.find((e) => e.id === id)
    if (!envio) return
    detalle.addEventListener('toggle', () => {
      if (!detalle.open) return
      const contenedor = document.querySelector(`#mapa-envio-${id}`)
      if (!contenedor || contenedor.dataset.mapaListo) return
      contenedor.dataset.mapaListo = '1'
      crearMapaLectura(contenedor, envio)
    })
  })
}

// ---------------------------------------------------------------------------
// Manejo de errores
// ---------------------------------------------------------------------------
function manejarError(error) {
  if (/sesión expirada/i.test(error.message)) {
    state.user = null
    renderAuth('login')
    mensaje(error.message, 'warning')
    return
  }

  renderShell(`
    <div class="card">
      <div class="card-header">
        <h2>No se pudo completar la operación</h2>
        <p>${escapar(error.message)}</p>
      </div>
    </div>
  `)
}

// ---------------------------------------------------------------------------
// Acciones y navegación
// ---------------------------------------------------------------------------
async function manejarNav(destino) {
  if (destino === 'login') return renderAuth('login')
  if (destino === 'registro') return renderAuth('registro')
  if (destino === 'rastreo') return renderRastreo()

  // home: dashboard si hay sesión, login en caso contrario.
  if (state.user) return mostrarDashboard()
  return renderAuth('login')
}

async function manejarAccion(elemento) {
  const accion = elemento.dataset.accion
  const id = Number(elemento.dataset.id)

  try {
    if (accion === 'logout') {
      api.logout()
      state.user = null
      renderAuth('login')
      mensaje('Sesión cerrada correctamente.', 'success')
      return
    }

    if (accion === 'toggle-nuevo-envio') {
      // Conserva lo escrito antes de colapsar/expandir el formulario.
      leerBorradorEnvio()
      state.mostrarFormEnvio = !state.mostrarFormEnvio
      await mostrarDashboard()
      return
    }

    if (accion === 'filtrar') {
      const selector = document.querySelector('#filtro-estado')
      state.filtroEstado = selector ? selector.value : ''
      await mostrarDashboard()
      return
    }

    if (accion === 'limpiar-filtro') {
      state.filtroEstado = ''
      await mostrarDashboard()
      return
    }

    if (accion === 'cancelar-envio') {
      if (!window.confirm('¿Cancelar este envío? Esta acción no se puede deshacer.')) return
      await api.cancelarEnvio(id)
      await mostrarDashboard()
      mensaje('Envío cancelado correctamente.', 'success')
      return
    }

    if (accion === 'eliminar-envio') {
      if (!window.confirm('¿Eliminar este envío?')) return
      await api.eliminarEnvio(id)
      await mostrarDashboard()
      mensaje('Envío eliminado correctamente.', 'success')
      return
    }

    if (accion === 'actualizar-estado') {
      const estado = document.querySelector(`#estado-${id}`).value
      const comentario = document.querySelector(`#comentario-${id}`).value
      await api.cambiarEstado(id, estado, comentario)
      await mostrarDashboard()
      mensaje('Estado actualizado correctamente.', 'success')
      return
    }

    if (accion === 'actualizar-pago') {
      const estadoPago = document.querySelector(`#pago-${id}`).value
      await api.cambiarPago(id, estadoPago)
      await mostrarDashboard()
      mensaje('Estado de pago actualizado correctamente.', 'success')
      return
    }

    if (accion === 'asignar') {
      const selector = document.querySelector(`#repartidor-${id}`)
      const repartidorId = Number(selector.value)
      if (!repartidorId) {
        mensaje('Selecciona un repartidor antes de asignar.', 'warning')
        return
      }
      await api.asignarEnvio(id, repartidorId)
      await mostrarDashboard()
      mensaje('Repartidor asignado correctamente.', 'success')
      return
    }

    if (accion === 'eliminar-tarifa') {
      if (!window.confirm('¿Eliminar esta tarifa?')) return
      await api.eliminarTarifa(id)
      await mostrarDashboard()
      mensaje('Tarifa eliminada correctamente.', 'success')
      return
    }
  } catch (error) {
    manejarError(error)
  }
}

async function manejarFormulario(form) {
  const tipo = form.dataset.form
  const datos = Object.fromEntries(new FormData(form).entries())

  try {
    if (tipo === 'login') {
      state.user = await api.login(datos.username, datos.password)
      await mostrarDashboard()
      mensaje('Bienvenido de nuevo.', 'success')
      return
    }

    if (tipo === 'registro') {
      state.user = await api.registro(datos)
      await mostrarDashboard()
      mensaje('Cuenta creada correctamente.', 'success')
      return
    }

    if (tipo === 'rastreo') {
      const envio = await api.rastrear(datos.codigo.trim())
      renderRastreoResultado(envio)
      return
    }

    if (tipo === 'nuevo-envio') {
      // Las coordenadas son opcionales: si están vacías no se envían.
      ;['origen_lat', 'origen_lng', 'destino_lat', 'destino_lng'].forEach((k) => {
        if (datos[k] === '') delete datos[k]
      })
      await api.crearEnvio(datos)
      // Se colapsa el formulario y se limpia el filtro para que el nuevo envío sea visible.
      state.mostrarFormEnvio = false
      state.nuevoEnvioDraft = null
      state.filtroEstado = ''
      await mostrarDashboard()
      mensaje('Envío registrado correctamente.', 'success')
      return
    }

    if (tipo === 'nueva-tarifa') {
      await api.crearTarifa(datos)
      await mostrarDashboard()
      mensaje('Tarifa guardada correctamente.', 'success')
      return
    }
  } catch (error) {
    manejarError(error)
  }
}

// ---------------------------------------------------------------------------
// Delegación de eventos (se registra una sola vez sobre #app)
// ---------------------------------------------------------------------------
app.addEventListener('click', async (event) => {
  const botonTema = event.target.closest('#theme-toggle')
  if (botonTema) {
    alternarTema()
    return
  }

  const enlaceNav = event.target.closest('[data-nav]')
  if (enlaceNav) {
    event.preventDefault()
    await manejarNav(enlaceNav.dataset.nav)
    return
  }

  const accion = event.target.closest('[data-accion]')
  if (accion) {
    event.preventDefault()
    await manejarAccion(accion)
  }
})

app.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]')
  if (!form) return
  event.preventDefault()
  await manejarFormulario(form)
})

// ---------------------------------------------------------------------------
// Arranque de la aplicación
// ---------------------------------------------------------------------------
function iniciar() {
  iniciarTema()
  if (state.user) {
    mostrarDashboard()
  } else {
    renderAuth('login')
  }
}

iniciar()
