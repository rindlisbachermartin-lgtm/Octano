import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
jest.mock('../../app/composables/useComprobantes', () => ({ useComprobantes: jest.fn() }))
jest.mock('../../app/utils/presupuestoApi', () => ({ paginasPresupuestos: jest.fn() }))
jest.mock('../../app/utils/comprobantePdf', () => ({ crearPdfComprobante: jest.fn() }))
const { useComprobantes } = require('../../app/composables/useComprobantes')
const { paginasPresupuestos } = require('../../app/utils/presupuestoApi')
const Pagina = require('../../app/pages/facturacion/index.vue').default
const Manual = require('../../app/components/facturacion/ModalComprobanteManual.vue').default
const Visor = require('../../app/components/facturacion/ModalVisorComprobante.vue').default
const Editor = require('../../app/components/common/EditorRepuestos.vue').default
const caja = { template: '<section><slot /></section>' }
const boton = (w, texto) => w.findAll('button').find(b => b.text() === texto)
const orden = { ordenId: 90, clienteId: 1, vehiculoId: 2, descripcion: 'Distribución', clienteNombre: 'Ana', patente: 'ABC123', marca: 'Ford', modelo: 'Ka', total: 240 }
const items = [{ renglon: 1, repuestoId: 7, descripcion: 'Correa de OT', cantidad: 2, precioUnitario: 80, subtotal: 160 }, { renglon: 2, repuestoId: null, descripcion: 'Insumo', cantidad: 1, precioUnitario: 30, subtotal: 30 }]
const parte = { nombre: 'Taller', condicionIva: 'Responsable Monotributo' }
const borrador = { ...orden, id: 10, estado: 'BORRADOR', numero: null, tipo: 'X', puntoVenta: 3, fecha: '2026-11-30', manoObra: 50, porcentajeIva: 0, totalRepuestos: 190, subtotal: 240, montoIva: 0, saldo: 240, pagado: 0, items, cobros: [], emisor: parte, receptor: parte, vehiculo: { marca: 'Ford', modelo: 'Ka', patente: 'ABC123', anio: 2020 } }
let api, originales, notify
beforeEach(() => {
  originales = { useAuthApi: globalThis.useAuthApi, useRoute: globalThis.useRoute, useWorkshopDay: globalThis.useWorkshopDay, useBusquedaTitulares: globalThis.useBusquedaTitulares, $fetch: globalThis.$fetch, useWorkshopToast: globalThis.useWorkshopToast }
  notify = jest.fn()
  Object.assign(globalThis, {
    useAuthApi: () => ({ authorization: ref({ Authorization: 'test' }), user: ref({ tallerId: 1 }), workshopName: ref('Taller') }),
    useRoute: () => ({ query: {} }), useWorkshopDay: () => ({ today: ref('2026-11-30') }),
    useBusquedaTitulares: () => ({ resultados: ref([]), cargando: ref(false), error: ref('') }),
    useWorkshopToast: () => ({ notify }),
    $fetch: jest.fn(async url => {
      if (url === '/api/ordenes-trabajo/90') return { orden: { descripcion: orden.descripcion, manoObra: 50, porcentajeIva: 0 }, items }
      if (url === '/api/condiciones-iva') return [{ id: 1, nombre: parte.condicionIva }]
      if (url === '/api/repuestos/7') return { id: 7, descripcion: 'Correa de OT', activo: true }
      if (url === '/api/clientes/1') return { condicionIvaId: 1 }
      return { condicionIva: { id: 1 } }
    }),
  })
  paginasPresupuestos.mockResolvedValue([])
  api = { cargando: ref(false), error: ref(''), todos: ref([]), ordenesPendientes: ref([orden]), cargandoOrdenes: ref(false), errorOrdenes: ref(''),
    recargar: jest.fn(), obtener: jest.fn().mockResolvedValue(borrador), crearDesdeOrden: jest.fn().mockResolvedValue(borrador), guardar: jest.fn(), emitir: jest.fn().mockResolvedValue({ ...borrador, estado: 'EMITIDO', numero: 1, tipo: 'C' }), cobrar: jest.fn() }
  useComprobantes.mockReturnValue(api)
})
afterEach(() => Object.assign(globalThis, originales))
function montar() {
  return mount(Pagina, { global: { components: { FacturacionModalComprobanteManual: Manual, FacturacionModalVisorComprobante: Visor, CommonEditorRepuestos: Editor },
    stubs: { CommonModalDialog: caja, CommonDocumentPreview: caja, CommonDatePicker: true, CommonBrandLogo: true, CommonOctanoLogo: true, FacturacionModalComprobantePago: true } } })
}

test('Armar manualmente consulta la OT antes de abrir y muestra sus repuestos, cantidades, precios y mano de obra', async () => {
  const w = montar(); await flushPromises()
  await boton(w, 'Armar manualmente').trigger('click'); await flushPromises()
  expect(w.get('.parts-table').text()).toContain('Correa de OT')
  expect(w.get('.parts-table').text()).toContain('Insumo')
  expect(w.findComponent(Editor).props('modelValue')[0]).toMatchObject({ quantity: 2, unitPrice: 80 })
  expect(w.get('.totales').text()).toContain('240,00')
  expect($fetch.mock.calls.filter(([url]) => url === '/api/ordenes-trabajo/90')).toHaveLength(1)
  expect(api.crearDesdeOrden).not.toHaveBeenCalled()
  expect(api.guardar).not.toHaveBeenCalled()
})

test('si falla la consulta de OT, no abre un formulario vacío', async () => {
  const w = montar(); await flushPromises()
  $fetch.mockRejectedValueOnce({ statusCode: 503 })
  await boton(w, 'Armar manualmente').trigger('click'); await flushPromises()
  expect(w.findComponent(Manual).props('open')).toBe(false)
  expect(notify).toHaveBeenCalledWith(expect.stringContaining('No pudimos cargar la OT'))
})

test.each(['orden', 'borrador'])('Emitir factura de %s muestra el resumen y solo emite al confirmar', async origen => {
  if (origen === 'borrador') { api.todos.value = [borrador]; api.ordenesPendientes.value = [] }
  const w = montar(); await flushPromises()
  await boton(w, 'Emitir factura').trigger('click'); await flushPromises()
  expect(w.text()).toContain('Revisar factura antes de emitir')
  expect(w.get('.invoice-items-table').text()).toContain('Correa de OT')
  expect(w.findComponent(Visor).props('comprobante').total).toBe(240)
  expect(api.emitir).not.toHaveBeenCalled()
  await boton(w, 'Confirmar emisión').trigger('click'); await flushPromises()
  expect(api.emitir).toHaveBeenCalledTimes(1)
  expect(api.emitir).toHaveBeenCalledWith(10)
  expect(w.findComponent(Visor).props('comprobante').estado).toBe('EMITIDO')
})

test('volver del resumen no emite la factura', async () => {
  const w = montar(); await flushPromises()
  await boton(w, 'Emitir factura').trigger('click'); await flushPromises()
  await boton(w, 'Volver').trigger('click')
  expect(api.emitir).not.toHaveBeenCalled()
  expect(w.findComponent(Visor).props('open')).toBe(false)
})

test('un error al emitir conserva el resumen para reintentar', async () => {
  api.emitir.mockRejectedValueOnce({ statusCode: 400, data: { detail: 'Faltan datos fiscales.' } })
  const w = montar(); await flushPromises()
  await boton(w, 'Emitir factura').trigger('click'); await flushPromises()
  await boton(w, 'Confirmar emisión').trigger('click'); await flushPromises()
  expect(w.get('[role=alert]').text()).toContain('Faltan datos fiscales')
  expect(w.findComponent(Visor).props('comprobante').estado).toBe('BORRADOR')
  await boton(w, 'Confirmar emisión').trigger('click'); await flushPromises()
  expect(api.emitir).toHaveBeenCalledTimes(2)
})

test('bloquea confirmaciones duplicadas y el cierre mientras se emite', async () => {
  let terminar
  api.emitir.mockReturnValueOnce(new Promise(resolve => { terminar = resolve }))
  const w = montar(); await flushPromises()
  await boton(w, 'Emitir factura').trigger('click'); await flushPromises()
  const confirmar = boton(w, 'Confirmar emisión')
  await confirmar.trigger('click')
  w.findComponent(Visor).vm.$emit('confirm')
  await flushPromises()
  expect(api.emitir).toHaveBeenCalledTimes(1)
  expect(boton(w, 'Volver').element.disabled).toBe(true)
  terminar({ ...borrador, estado: 'EMITIDO', numero: 1, tipo: 'C' }); await flushPromises()
})

test('editar desde el resumen abre el borrador con sus repuestos sin emitirlo', async () => {
  const w = montar(); await flushPromises()
  await boton(w, 'Emitir factura').trigger('click'); await flushPromises()
  await boton(w, 'Editar borrador').trigger('click'); await flushPromises()
  expect(w.findComponent(Manual).props('open')).toBe(true)
  expect(w.get('.parts-table').text()).toContain('Correa de OT')
  expect(api.emitir).not.toHaveBeenCalled()
})
