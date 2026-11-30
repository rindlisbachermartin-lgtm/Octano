export const estadosOrden = {
  PENDIENTE_INGRESO: 'Pendiente de ingreso', EN_ESPERA: 'En espera',
  EN_PROCESO: 'En proceso', FINALIZADO: 'Finalizado', CANCELADO: 'Cancelado',
} as const

export const tiposTrabajoOrden = { SERVICE: 'Service', DISTRIBUCION: 'Distribución', OTRO: 'Otro trabajo' } as const
export const filtrosOrden = { ACEITE: 'Filtro de aceite', AIRE: 'Filtro de aire', HABITACULO: 'Filtro de habitáculo', COMBUSTIBLE: 'Filtro de combustible' } as const
export type EstadoOrden = keyof typeof estadosOrden
export type TipoTrabajoOrden = keyof typeof tiposTrabajoOrden
export type FiltroOrden = keyof typeof filtrosOrden
export const componentesDistribucionOrden = { CORREA_DENTADA: 'Correa dentada', TENSORES: 'Tensores', RODAMIENTO: 'Rodamientos', AGUA_DESTILADA: 'Agua destilada', REFRIGERANTE: 'Refrigerante', CORREA_POLI_V: 'Correa poli V' } as const
export type ComponenteDistribucionOrden = keyof typeof componentesDistribucionOrden

export interface OrdenApi {
  id: number
  clienteId: number
  vehiculoId: number
  turnoId: number | null
  presupuestoId: number | null
  mecanicoId: number | null
  descripcion: string
  tiposTrabajo: TipoTrabajoOrden[]
  indicaciones: string
  diagnostico: string
  observacionesMecanico: string
  kilometraje: number | null
  proximoServiceKm?: number | null
  proximaDistribucionKm?: number | null
  componentesDistribucion?: ComponenteDistribucionOrden[]
  aceite: string
  filtros: FiltroOrden[]
  manoObra: number
  porcentajeIva: number
  estado: EstadoOrden
  motivoCancelacion: string
  fechaCreacion: string
  ingresoFecha: string | null
  inicioFecha: string | null
  finFecha: string | null
  clienteNombre: string
  patente: string
  marca: string
  modelo: string
  version: string | null
  mecanicoNombre: string | null
  fechaTurno: string | null
  horaInicioTurno: string | null
}

export interface DetalleOrdenApi {
  kilometrajeActual?: number | null
  orden: OrdenApi
  tareas: { id: number; descripcion: string; completada: boolean }[]
  items: { id: number; repuestoId: number | null; codigoOem: string | null; descripcion: string; cantidad: number; precioUnitario: number; subtotal: number; presupuestado: boolean; consumido: boolean }[]
  fotos: { id: number; sector: string; tipoContenido: string; fecha: string }[]
  progreso: number
  totalRepuestos: number
  subtotal: number
  montoIva: number
  total: number
}

export interface PaginaOrdenes<T> {
  contenido: T[]
  totalElementos: number
  totalPaginas: number
}

export function fechaOrden(fecha: string | null) {
  return fecha ? new Date(fecha).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : 'Sin registrar'
}

export function cierreOrden(kilometraje: number | null | '', observacionesMecanico: string, aceite: string, filtros: FiltroOrden[], service: boolean, kilometrajeActual: number | null = null, intervaloServiceKm: number | null | '' = null, distribucion = false, intervaloDistribucionKm: number | null | '' = null, componentesDistribucion: ComponenteDistribucionOrden[] = []) {
  if (typeof kilometraje !== 'number' || !Number.isInteger(kilometraje) || kilometraje < 0 || kilometraje > 9999999) {
    throw new Error('Ingresá un kilometraje entero entre 0 y 9999999.')
  }
  if (kilometrajeActual !== null && kilometraje < kilometrajeActual) {
    throw new Error(`El kilometraje no puede ser menor al actual del vehículo (${kilometrajeActual.toLocaleString('es-AR')} km).`)
  }
  if (service && !aceite.trim()) throw new Error('Indicá el aceite utilizado en el service.')
  for (const [aplica, intervalo, tipo] of [[service, intervaloServiceKm, 'service'], [distribucion, intervaloDistribucionKm, 'cambio de distribución']] as const) {
    if (aplica && (typeof intervalo !== 'number' || !Number.isInteger(intervalo) || intervalo <= 0 || intervalo > 9999999 - kilometraje)) {
      throw new Error(`Indicá en cuántos kilómetros corresponde el próximo ${tipo}, sin superar 9999999 km en total.`)
    }
  }
  return { kilometraje, observacionesMecanico: observacionesMecanico.trim(), aceite: service ? aceite.trim() : '', filtros: service ? [...filtros] : [], intervaloServiceKm: service ? intervaloServiceKm : null, intervaloDistribucionKm: distribucion ? intervaloDistribucionKm : null, componentesDistribucion: distribucion ? [...componentesDistribucion] : [] }
}
