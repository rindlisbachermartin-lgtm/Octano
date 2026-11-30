import { navigationRef, apiRequest } from '~/utils/navigationCache'
import { onScopeDispose } from 'vue'
import { authError } from './useAuthApi'
import { notificarCambioDashboard } from './useDashboardCambios'
import {
  todasLasPaginas,
  type ComprobanteApi,
  type ComprobanteResumenApi,
  type MedioPago,
  type OrdenPendienteApi,
} from '~/utils/comprobanteApi'

export interface SolicitudComprobante {
  ordenId: number | null
  vehiculoId: number
  descripcion: string
  manoObra: number
  porcentajeIva: number
  condicionIvaEmisorId?: number | null
  condicionIvaReceptorId?: number | null
  puntoVenta?: number
  items: {
    repuestoId?: number | null
    descripcion: string
    cantidad: number
    precioUnitario: number
  }[]
}

export interface DatosCobro {
  medioPago: MedioPago
  importe: number
  observaciones: string
}

export function useComprobantes() {
  const auth = useAuthApi()
  const headers = computed(() => auth.authorization.value)
  const cargando = ref(false)
  const error = ref('')
  const todos = navigationRef<ComprobanteResumenApi[]>('composables/useComprobantes.ts:todos', () => [])
  const ordenesPendientes = navigationRef<OrdenPendienteApi[]>('composables/useComprobantes.ts:ordenesPendientes', () => [])
  const cargandoOrdenes = ref(false)
  const errorOrdenes = ref('')
  const revision = ref(0)
  const ultimosFiltros = ref<{ q?: string; desde?: string; hasta?: string }>({})
  const ultimosFiltrosOrdenes = ref<{ q?: string; conPresupuesto?: boolean | null }>({})
  let consulta = 0
  let consultaOrdenes = 0
  onScopeDispose(() => { consulta++; consultaOrdenes++ })

  function escapar(filtros: { q?: string; desde?: string; hasta?: string }) {
    return {
      ...(filtros.q?.trim() ? { q: filtros.q.trim() } : {}),
      ...(filtros.desde ? { desde: filtros.desde } : {}),
      ...(filtros.hasta ? { hasta: filtros.hasta } : {}),
    }
  }

  async function cargar(filtros: { q?: string; desde?: string; hasta?: string } = {}) {
    if (!headers.value) return
    const actual = ++consulta
    ultimosFiltros.value = filtros
    cargando.value = true
    error.value = ''
    try {
      const resultado = await todasLasPaginas<ComprobanteResumenApi>('/api/comprobantes', headers.value, escapar(filtros))
      if (actual === consulta) todos.value = resultado
    } catch (err) {
      if (actual === consulta) error.value = authError(err, 'No pudimos cargar los comprobantes.')
    } finally {
      if (actual === consulta) cargando.value = false
    }
  }

  async function cargarOrdenes(filtros: { q?: string; conPresupuesto?: boolean | null } = {}) {
    if (!headers.value) return
    const actual = ++consultaOrdenes
    ultimosFiltrosOrdenes.value = filtros
    cargandoOrdenes.value = true
    errorOrdenes.value = ''
    try {
      const query = {
        ...(filtros.q?.trim() ? { q: filtros.q.trim() } : {}),
        ...(filtros.conPresupuesto == null ? {} : { conPresupuesto: filtros.conPresupuesto }),
      }
      const resultado = await todasLasPaginas<OrdenPendienteApi>('/api/comprobantes/ordenes-pendientes', headers.value, query)
      if (actual === consultaOrdenes) ordenesPendientes.value = resultado
    } catch (err) {
      if (actual === consultaOrdenes) errorOrdenes.value = authError(err, 'No pudimos cargar las órdenes finalizadas.')
    } finally {
      if (actual === consultaOrdenes) cargandoOrdenes.value = false
    }
  }

  async function recargar(
    filtros: { q?: string; desde?: string; hasta?: string } = ultimosFiltros.value,
    filtrosOrdenes: { q?: string; conPresupuesto?: boolean | null } = ultimosFiltrosOrdenes.value,
  ) {
    revision.value++
    await Promise.all([cargar(filtros), cargarOrdenes(filtrosOrdenes)])
  }

  function obtener(id: number) {
    return apiRequest<ComprobanteApi>(`/api/comprobantes/${id}`, { headers: headers.value ?? undefined })
  }

  async function crearDesdeOrden(ordenId: number) {
    const respuesta = await apiRequest<ComprobanteApi>(`/api/comprobantes/desde-orden/${ordenId}`, {
      method: 'POST', headers: headers.value ?? undefined,
    })
    await recargar()
    notificarCambioDashboard()
    return respuesta
  }

  async function guardar(solicitud: SolicitudComprobante, id?: number) {
    const respuesta = await apiRequest<ComprobanteApi>(id ? `/api/comprobantes/${id}` : '/api/comprobantes', {
      method: id ? 'PUT' : 'POST', headers: headers.value ?? undefined, body: solicitud,
    })
    await recargar()
    notificarCambioDashboard()
    return respuesta
  }

  async function emitir(id: number) {
    const respuesta = await apiRequest<ComprobanteApi>(`/api/comprobantes/${id}/emision`, {
      method: 'POST', headers: headers.value ?? undefined,
    })
    await recargar()
    notificarCambioDashboard()
    return respuesta
  }

  async function cobrar(id: number, datos: DatosCobro) {
    const respuesta = await apiRequest<ComprobanteApi>(`/api/comprobantes/${id}/cobro`, {
      method: 'POST', headers: headers.value ?? undefined, body: datos,
    })
    await recargar()
    notificarCambioDashboard()
    return respuesta
  }

  async function cobrarOrden(ordenId: number, datos: DatosCobro) {
    const respuesta = await apiRequest<ComprobanteApi>(`/api/comprobantes/desde-orden/${ordenId}/cobro`, {
      method: 'POST', headers: headers.value ?? undefined, body: datos,
    })
    await recargar()
    notificarCambioDashboard()
    return respuesta
  }

  return {
    cargando, error, todos, ordenesPendientes, cargandoOrdenes, errorOrdenes, revision,
    cargar, cargarOrdenes, recargar, obtener, crearDesdeOrden, guardar, emitir, cobrar, cobrarOrden,
  }
}
