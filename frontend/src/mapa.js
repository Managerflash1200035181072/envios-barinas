// Utilidades de mapa para el frontend SGAB.
// Usa Leaflet + OpenStreetMap para mostrar mapas y Nominatim para buscar
// direcciones dentro del estado Barinas (sin API key).

import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Centro aproximado de Barinas ciudad y límites del estado Barinas.
const BARINAS_CENTRO = [8.6226, -70.2075]
const BARINAS_BOUNDS = L.latLngBounds([6.8, -71.9], [9.5, -67.4])
// viewbox de Nominatim: lonOeste,latNorte,lonEste,latSur
const BARINAS_VIEWBOX = '-71.9,9.5,-67.4,6.8'

// Instancias activas para poder destruirlas al re-renderizar la SPA.
const mapasActivos = []

// Icono simple por color (evita problemas de assets del marcador por defecto).
function crearIcono(color) {
  return L.divIcon({
    className: 'mapa-marcador-wrapper',
    html: `<span class="mapa-marcador" style="--marcador-color:${color}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
    popupAnchor: [0, -18],
  })
}

const ICONO_ORIGEN = crearIcono('#0f766e')
const ICONO_DESTINO = crearIcono('#f9735b')
const ICONO_SELECTOR = crearIcono('#0f766e')

function crearMapa(contenedor) {
  const mapa = L.map(contenedor, {
    center: BARINAS_CENTRO,
    zoom: 13,
    maxBounds: BARINAS_BOUNDS.pad(0.2),
  })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(mapa)
  mapasActivos.push(mapa)
  return mapa
}

// Destruye todos los mapas montados (se llama antes de cada re-render).
export function destruirMapas() {
  while (mapasActivos.length) {
    const mapa = mapasActivos.pop()
    try {
      mapa.remove()
    } catch (error) {
      // El contenedor ya no existe; no es necesario hacer nada.
    }
  }
}

// Indica si un resultado de Nominatim pertenece al estado Barinas.
function esDeBarinas(item) {
  const addr = item.address || {}
  const estado = String(
    addr.state || addr.region || addr.state_district || addr.county || '',
  ).toLowerCase()
  const nombre = String(item.display_name || '').toLowerCase()
  const lat = parseFloat(item.lat)
  const lon = parseFloat(item.lon)
  const dentroDelBbox =
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    BARINAS_BOUNDS.contains([lat, lon])

  if (estado.includes('barinas')) return true
  // Fallback: nombre y coordenadas dentro del área de Barinas.
  return dentroDelBbox && nombre.includes('barinas')
}

// Busca direcciones en Nominatim limitadas al estado Barinas.
export async function buscarDirecciones(texto) {
  const q = texto.trim()
  if (q.length < 3) return []
  // Se sesga la consulta a Barinas para evitar resultados de otros estados.
  const consulta = /barinas/i.test(q) ? q : `${q}, Barinas, Venezuela`
  const params = new URLSearchParams({
    format: 'jsonv2',
    q: consulta,
    limit: '8',
    countrycodes: 've',
    viewbox: BARINAS_VIEWBOX,
    bounded: '1',
    addressdetails: '1',
    'accept-language': 'es',
  })
  const respuesta = await fetch(
    `https://nominatim.openstreetmap.org/search?${params.toString()}`,
    { headers: { Accept: 'application/json' } },
  )
  if (!respuesta.ok) return []
  const datos = await respuesta.json()
  return (Array.isArray(datos) ? datos : []).filter(esDeBarinas).slice(0, 5)
}

// Intenta obtener una dirección legible a partir de coordenadas.
async function reverseGeocode(lat, lng) {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(lat),
    lon: String(lng),
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'es',
  })
  try {
    const respuesta = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      { headers: { Accept: 'application/json' } },
    )
    if (!respuesta.ok) return null
    const datos = await respuesta.json()
    return datos.display_name || null
  } catch (error) {
    return null
  }
}

// Crea un selector de ubicación (input + sugerencias + mapa + marcador).
// opts: { input, latInput, lngInput, sugerencias, mapaContenedor, estado }
export function crearSelectorMapa(opts) {
  const { input, latInput, lngInput, sugerencias, mapaContenedor, estado } = opts
  if (!input || !mapaContenedor) return null

  const mapa = crearMapa(mapaContenedor)
  let marcador = null
  let timer = null
  let seq = 0
  let revSeq = 0
  let silencioso = false

  function notificarCambio() {
    // Dispara un evento para que el formulario actualice el borrador en memoria.
    silencioso = true
    input.dispatchEvent(new Event('input', { bubbles: true }))
    silencioso = false
  }

  function fijarPunto(lat, lng, centrar = true) {
    latInput.value = Number(lat).toFixed(6)
    lngInput.value = Number(lng).toFixed(6)
    if (!marcador) {
      marcador = L.marker([lat, lng], { draggable: true, icon: ICONO_SELECTOR }).addTo(mapa)
      marcador.on('dragend', async () => {
        const pos = marcador.getLatLng()
        latInput.value = pos.lat.toFixed(6)
        lngInput.value = pos.lng.toFixed(6)
        const actual = ++revSeq
        if (estado) estado.textContent = 'Obteniendo dirección...'
        const nombre = await reverseGeocode(pos.lat, pos.lng)
        if (actual !== revSeq) return
        if (nombre) input.value = nombre
        if (estado) estado.textContent = nombre ? 'Ubicación ajustada en el mapa.' : 'Ubicación ajustada en el mapa.'
        notificarCambio()
      })
    } else {
      marcador.setLatLng([lat, lng])
    }
    if (centrar) mapa.setView([lat, lng], 16)
    // Fuerza repintado cuando el mapa estaba oculto o recién renderizado.
    setTimeout(() => mapa.invalidateSize(), 50)
    notificarCambio()
  }

  // Si ya había coordenadas (borrador), restaurarlas.
  const lat0 = parseFloat(latInput.value)
  const lng0 = parseFloat(lngInput.value)
  if (Number.isFinite(lat0) && Number.isFinite(lng0)) {
    fijarPunto(lat0, lng0, true)
  } else {
    mapa.setView(BARINAS_CENTRO, 12)
  }

  // Click en el mapa: coloca/mueve el marcador y actualiza la dirección.
  mapa.on('click', async (e) => {
    fijarPunto(e.latlng.lat, e.latlng.lng, false)
    const actual = ++revSeq
    if (estado) estado.textContent = 'Obteniendo dirección...'
    const nombre = await reverseGeocode(e.latlng.lat, e.latlng.lng)
    if (actual !== revSeq) return
    if (nombre) {
      input.value = nombre
      notificarCambio()
    }
    if (estado) estado.textContent = 'Ubicación seleccionada en el mapa.'
  })

  function limpiarSugerencias() {
    if (sugerencias) sugerencias.innerHTML = ''
  }

  function seleccionarSugerencia(item) {
    input.value = item.display_name
    fijarPunto(parseFloat(item.lat), parseFloat(item.lon), true)
    if (estado) estado.textContent = 'Dirección seleccionada desde sugerencias.'
    limpiarSugerencias()
  }

  function mostrarSugerencias(items) {
    if (!sugerencias) return
    if (!items.length) {
      sugerencias.innerHTML = '<li class="sugerencia-vacia">Sin resultados en Barinas.</li>'
      return
    }
    sugerencias.innerHTML = items
      .map(
        (item, i) => `
        <li>
          <button type="button" class="sugerencia-item" data-idx="${i}">
            ${escapar(item.display_name)}
          </button>
        </li>`,
      )
      .join('')
    sugerencias.querySelectorAll('[data-idx]').forEach((btn) => {
      // mousedown evita que el blur del input limpie la lista antes de seleccionar.
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault()
        const item = items[Number(btn.dataset.idx)]
        if (item) seleccionarSugerencia(item)
      })
      btn.addEventListener('click', () => {
        const item = items[Number(btn.dataset.idx)]
        if (item) seleccionarSugerencia(item)
      })
    })
  }

  // Búsqueda con debounce mientras el usuario escribe.
  input.addEventListener('input', () => {
    if (silencioso) return
    latInput.value = ''
    lngInput.value = ''
    if (estado) estado.textContent = ''
    window.clearTimeout(timer)
    const texto = input.value.trim()
    if (texto.length < 3) {
      limpiarSugerencias()
      return
    }
    timer = window.setTimeout(async () => {
      const actual = ++seq
      if (estado) estado.textContent = 'Buscando direcciones...'
      try {
        const items = await buscarDirecciones(texto)
        if (actual !== seq) return
        mostrarSugerencias(items)
        if (estado) estado.textContent = items.length ? '' : 'Sin resultados en Barinas.'
      } catch (error) {
        if (actual !== seq) return
        if (estado) estado.textContent = 'No se pudo buscar la dirección.'
      }
    }, 350)
  })

  // Cerrar sugerencias al salir del campo.
  input.addEventListener('blur', () => {
    window.setTimeout(limpiarSugerencias, 150)
  })

  // Ajustar tamaño si el contenedor estaba oculto.
  setTimeout(() => mapa.invalidateSize(), 50)

  return { mapa }
}

// Muestra un mapa de solo lectura con origen y destino.
export function crearMapaLectura(contenedor, envio) {
  if (!contenedor) return null
  const mapa = crearMapa(contenedor)
  const puntos = []

  const oLat = parseFloat(envio.origen_lat)
  const oLng = parseFloat(envio.origen_lng)
  const dLat = parseFloat(envio.destino_lat)
  const dLng = parseFloat(envio.destino_lng)

  if (Number.isFinite(oLat) && Number.isFinite(oLng)) {
    L.marker([oLat, oLng], { icon: ICONO_ORIGEN })
      .addTo(mapa)
      .bindPopup(`<strong>Origen</strong><br>${escapar(envio.direccion_origen || '')}`)
    puntos.push([oLat, oLng])
  }
  if (Number.isFinite(dLat) && Number.isFinite(dLng)) {
    L.marker([dLat, dLng], { icon: ICONO_DESTINO })
      .addTo(mapa)
      .bindPopup(`<strong>Destino</strong><br>${escapar(envio.direccion_destino || '')}`)
    puntos.push([dLat, dLng])
  }

  if (puntos.length === 2) {
    mapa.fitBounds(L.latLngBounds(puntos), { padding: [30, 30] })
  } else if (puntos.length === 1) {
    mapa.setView(puntos[0], 15)
  } else {
    mapa.setView(BARINAS_CENTRO, 12)
  }

  setTimeout(() => mapa.invalidateSize(), 50)
  return { mapa }
}

// Escapa HTML para mostrar texto seguro en sugerencias/popups.
function escapar(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
