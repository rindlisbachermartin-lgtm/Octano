import { ref, type Ref } from 'vue'
type ApiOptions = NonNullable<Parameters<typeof $fetch>[1]>

// Solo memoria del navegador: nunca compartir datos privados entre peticiones SSR.
const responses = new Map<string, { data: unknown; expires: number }>()
interface Pending { promise: Promise<unknown>; controller: AbortController; users: number }
const pending = new Map<string, Pending>()
const states = new Map<string, { value: Ref; reset: () => void }>()
const MAX_RESPONSES = 100
export const NAVIGATION_TTL = 60_000
let revision = 0
let session = 0

export function invalidateNavigationCache() {
  revision++
  responses.clear()
  pending.clear()
}

export function clearNavigationMemory() {
  session++
  invalidateNavigationCache()
  states.forEach(state => state.reset())
  states.clear()
}

export function navigationRef<T>(key: string, initial: () => T): Ref<T> {
  if (typeof window === 'undefined') return ref(initial()) as Ref<T>
  if (!states.has(key)) {
    const value = ref(initial()) as Ref<T>
    states.set(key, { value, reset: () => { value.value = initial() } })
  }
  return states.get(key)!.value as Ref<T>
}

function withSignal<T>(request: Promise<T>, release: () => void, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return request.finally(release)
  if (signal.aborted) {
    release()
    return Promise.reject(signal.reason ?? new DOMException('Consulta cancelada', 'AbortError'))
  }
  return new Promise((resolve, reject) => {
    let released = false
    const finish = () => { if (!released) { released = true; release() } }
    const abort = () => { finish(); reject(signal.reason ?? new DOMException('Consulta cancelada', 'AbortError')) }
    signal.addEventListener('abort', abort, { once: true })
    request.then(resolve, reject).finally(() => { signal.removeEventListener('abort', abort); finish() })
  })
}

// Los listados son JSON; cada consumidor recibe su copia para no alterar la caché.
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))
const listRoute = /^\/api\/(clientes|vehiculos|repuestos|usuarios|mecanicos|turnos|presupuestos|ordenes-trabajo|codigos-qr|comprobantes|cobros|condiciones-iva|aliquotas-iva|catalogo\/(marcas|modelos|versiones)|reportes\/resumen|comprobantes\/ordenes-pendientes)$/

async function fetchApi<T>(url: string, options: ApiOptions, currentSession: number): Promise<T> {
  try {
    const result = await $fetch<T>(url, options)
    if (session !== currentSession) throw new DOMException('La sesión cambió', 'AbortError')
    return result
  } catch (error) {
    const status = (error as { statusCode?: number; status?: number }).statusCode
      ?? (error as { status?: number }).status
    if (session === currentSession && (status === 401 || status === 403)) clearNavigationMemory()
    throw error
  }
}

export async function apiRequest<T>(url: string, options: ApiOptions = {}): Promise<T> {
  if (typeof window === 'undefined') return $fetch<T>(url, options)
  const currentSession = session
  const method = (options.method ?? 'GET').toUpperCase()
  if (method !== 'GET') {
    invalidateNavigationCache()
    try { return await fetchApi<T>(url, options, currentSession) }
    finally { invalidateNavigationCache() }
  }

  const authorization = new Headers(options.headers).get('Authorization')
  // Health, identidad, detalles, fotos y ficha pública siempre llegan al servidor.
  if (!authorization || !listRoute.test(url) || options.responseType && options.responseType !== 'json') {
    return fetchApi<T>(url, options, currentSession)
  }
  if (options.signal?.aborted) throw options.signal.reason ?? new DOMException('Consulta cancelada', 'AbortError')
  const query = Object.entries({ ...options.params, ...options.query })
    .filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b))
  const key = JSON.stringify([authorization, url, query])
  const cached = responses.get(key)
  if (cached && cached.expires > Date.now() && !['no-cache', 'no-store', 'reload'].includes(options.cache ?? '')) {
    return copy(cached.data) as T
  }

  const currentRevision = revision
  let entry = pending.get(key)
  if (!entry) {
    const controller = new AbortController()
    entry = { controller, users: 0, promise: Promise.resolve() }
    const current = entry
    // La cancelación de una pantalla no cancela una petición compartida por otra.
    entry.promise = (async () => {
      try {
        const result = await fetchApi<T>(url, { ...options, signal: controller.signal }, currentSession)
        if (controller.signal.aborted) throw controller.signal.reason
        if (session !== currentSession) throw new DOMException('La sesión cambió', 'AbortError')
        if (revision === currentRevision && options.cache !== 'no-store') {
          responses.delete(key)
          responses.set(key, { data: copy(result), expires: Date.now() + NAVIGATION_TTL })
          if (responses.size > MAX_RESPONSES) responses.delete(responses.keys().next().value!)
        }
        return result
      } finally {
        if (pending.get(key) === current) pending.delete(key)
      }
    })()
    pending.set(key, entry)
  }
  const current = entry
  current.users++
  const result = await withSignal(current.promise, () => {
    current.users--
    if (!current.users) {
      current.controller.abort()
      if (pending.get(key) === current) pending.delete(key)
    }
  }, options.signal)
  if (session !== currentSession) throw new DOMException('La sesión cambió', 'AbortError')
  // Una escritura que termina durante una lectura obliga a consultar de nuevo.
  if (revision !== currentRevision) return apiRequest<T>(url, options)
  return copy(result) as T
}
