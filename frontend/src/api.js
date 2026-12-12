// Cliente HTTP del frontend SGAB.
// Encapsula las peticiones a la API REST de Django y el manejo de los tokens
// JWT (access/refresh): guardado, envío y renovación automática.

// URL base de la API. Puede cambiarse con la variable de entorno VITE_API_URL.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

// Claves usadas en localStorage para persistir la sesión.
const CLAVES = {
  access: 'sgab_access',
  refresh: 'sgab_refresh',
  user: 'sgab_user',
}

// ---------------------------------------------------------------------------
// Utilidades de sesión
// ---------------------------------------------------------------------------
export function getAccess() {
  return localStorage.getItem(CLAVES.access)
}

export function getRefresh() {
  return localStorage.getItem(CLAVES.refresh)
}

export function getUsuario() {
  try {
    return JSON.parse(localStorage.getItem(CLAVES.user))
  } catch (error) {
    return null
  }
}

export function cerrarSesion() {
  localStorage.removeItem(CLAVES.access)
  localStorage.removeItem(CLAVES.refresh)
  localStorage.removeItem(CLAVES.user)
}

// ---------------------------------------------------------------------------
// Renovación automática del token de acceso
// ---------------------------------------------------------------------------
async function refrescarToken() {
  const refresh = getRefresh()
  if (!refresh) return false

  const respuesta = await fetch(`${API_URL}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
  if (!respuesta.ok) return false

  const datos = await respuesta.json()
  if (datos.access) localStorage.setItem(CLAVES.access, datos.access)
  return true
}

// ---------------------------------------------------------------------------
// Petición genérica con manejo de errores y reintento tras renovar el token
// ---------------------------------------------------------------------------
function extraerError(datos) {
  if (!datos) return null
  if (typeof datos === 'string') return datos
  if (datos.detail) return datos.detail
  if (Array.isArray(datos)) return datos.join(' ')

  return Object.entries(datos)
    .map(([campo, valor]) => {
      const texto = Array.isArray(valor) ? valor.join(' ') : valor
      return `${campo}: ${texto}`
    })
    .join(' | ')
}

async function peticion(
  path,
  { method = 'GET', body = null, auth = true, retry = true } = {},
) {
  const headers = {}
  if (body !== null) headers['Content-Type'] = 'application/json'
  if (auth && getAccess()) headers.Authorization = `Bearer ${getAccess()}`

  const respuesta = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  })

  // Si el access expiró, se renueva con el refresh y se repite la petición.
  if (respuesta.status === 401 && auth && retry && getRefresh()) {
    const renovado = await refrescarToken()
    if (renovado) return peticion(path, { method, body, auth, retry: false })
    cerrarSesion()
    throw new Error('Sesión expirada. Vuelve a iniciar sesión.')
  }

  if (!respuesta.ok) {
    let detalle = `Error ${respuesta.status}`
    try {
      const datos = await respuesta.json()
      detalle = extraerError(datos) || detalle
    } catch (error) {
      // La respuesta no trae cuerpo JSON (se conserva el mensaje por defecto).
    }
    throw new Error(detalle)
  }

  if (respuesta.status === 204) return null
  return respuesta.json()
}

// ---------------------------------------------------------------------------
// Endpoints de la API
// ---------------------------------------------------------------------------
export const api = {
  async login(username, password) {
    const tokens = await peticion('/auth/token/', {
      method: 'POST',
      body: { username, password },
      auth: false,
    })
    localStorage.setItem(CLAVES.access, tokens.access)
    localStorage.setItem(CLAVES.refresh, tokens.refresh)

    const user = await peticion('/auth/me/')
    localStorage.setItem(CLAVES.user, JSON.stringify(user))
    return user
  },

  async registro(datos) {
    await peticion('/auth/register/', {
      method: 'POST',
      body: datos,
      auth: false,
    })
    // Tras registrarse, se inicia sesión automáticamente.
    return api.login(datos.username, datos.password)
  },

  logout() {
    cerrarSesion()
  },

  me() {
    return peticion('/auth/me/')
  },

  repartidores() {
    return peticion('/auth/repartidores/')
  },

  async envios(filtros = {}) {
    const query = new URLSearchParams()
    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor) query.append(clave, valor)
    })
    const datos = await peticion(`/envios/?${query.toString()}`)
    // DRF pagina los listados: se devuelve solo el arreglo de resultados.
    return datos.results ?? datos
  },

  crearEnvio(datos) {
    return peticion('/envios/', { method: 'POST', body: datos })
  },

  eliminarEnvio(id) {
    return peticion(`/envios/${id}/`, { method: 'DELETE' })
  },

  cancelarEnvio(id) {
    return peticion(`/envios/${id}/cancelar/`, { method: 'POST' })
  },

  cambiarEstado(id, estado, comentario = '') {
    return peticion(`/envios/${id}/estado/`, {
      method: 'POST',
      body: { estado, comentario },
    })
  },

  cambiarPago(id, estadoPago) {
    return peticion(`/envios/${id}/pago/`, {
      method: 'POST',
      body: { estado_pago: estadoPago },
    })
  },

  asignarEnvio(id, repartidorId) {
    return peticion(`/envios/${id}/asignar/`, {
      method: 'POST',
      body: { repartidor_id: repartidorId },
    })
  },

  rastrear(codigo) {
    return peticion(`/envios/rastreo/${encodeURIComponent(codigo)}/`, {
      auth: false,
    })
  },

  async tarifas() {
    const datos = await peticion('/tarifas/')
    return datos.results ?? datos
  },

  crearTarifa(datos) {
    return peticion('/tarifas/', { method: 'POST', body: datos })
  },

  eliminarTarifa(id) {
    return peticion(`/tarifas/${id}/`, { method: 'DELETE' })
  },

  resumen() {
    return peticion('/reportes/resumen/')
  },
}

export default api
