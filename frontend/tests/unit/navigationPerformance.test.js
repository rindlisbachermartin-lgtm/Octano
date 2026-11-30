import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { performance } from 'node:perf_hooks'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Clientes from '../../app/pages/clientes/index.vue'
import Vehiculos from '../../app/pages/vehiculos/index.vue'
import { apiRequest, clearNavigationMemory, NAVIGATION_TTL } from '../../app/utils/navigationCache'

const headers = { Authorization: 'Bearer rendimiento-fixture' }
const client = { id: 1, nombre: 'Ana Pérez', documento: '30123456', telefono: '1123456789', condicionIvaId: 1, activo: true }
const vehicle = { id: 1, clienteId: 1, clienteNombre: 'Ana Pérez', marca: 'Toyota', modelo: 'Hilux', patente: 'ABC123', anio: 2020, kilometraje: 50000, activo: true }
const page = (contenido, pagina = 0) => ({ contenido, pagina, totalPaginas: 2, totalElementos: 40 })
const fixture = (url, options = {}) => url === '/api/condiciones-iva' ? [{ id: 1, nombre: 'Consumidor Final' }]
  : page(Array.from({ length: 20 }, (_, i) => ({ ...(url === '/api/clientes' ? client : vehicle), id: i + 1 })), options.query?.pagina ?? 0)
const stubs = { ClientesModalFormularioCliente: true, ClientesModalDetalleCliente: true,
  VehiculosModalFormularioVehiculo: true, VehiculosModalDetalleVehiculo: true, VehiculosFormularioTitular: true, QrVincularApi: true }
const montar = component => mount(component, { global: { stubs } })
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

beforeEach(() => {
  Object.assign(globalThis, {
    useAuthApi: () => ({ authorization: ref(headers), user: ref({ id: 1, tallerId: 1 }), workshopName: ref('Taller de prueba'), puedeAdministrar: ref(true) }),
    useListView: () => ref('table'),
    useRoute: () => ({ query: {}, path: '/clientes' }),
    useDebouncedValue: source => source,
    $fetch: jest.fn(async (url, options) => fixture(url, options)),
  })
})

test('conserva filtros, página y datos al desmontar y volver a la pantalla', async () => {
  let w = montar(Clientes)
  await flushPromises()
  await w.get('input').setValue('Ana')
  await flushPromises()
  await w.findAll('button').find(b => b.text() === 'Siguiente').trigger('click')
  await flushPromises()
  expect($fetch.mock.calls.at(-1)[1].query).toMatchObject({ q: 'Ana', pagina: 1 })
  const calls = $fetch.mock.calls.length
  w.unmount()
  w = montar(Clientes)
  expect(w.get('input').element.value).toBe('Ana')
  expect(w.text()).toContain('Ana Pérez')
  expect(w.text()).not.toContain('Cargando clientes')
  await flushPromises()
  expect($fetch.mock.calls.length).toBe(calls)
  w.unmount()
})

test('una pantalla vencida conserva lo visible mientras actualiza y muestra errores accionables', async () => {
  let w = montar(Clientes)
  await flushPromises()
  w.unmount()
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + NAVIGATION_TTL + 1)
  let rejectRequest
  $fetch.mockImplementationOnce(() => new Promise((_, reject) => { rejectRequest = reject }))
  w = montar(Clientes)
  expect(w.text()).toContain('Ana Pérez')
  expect(w.text()).not.toContain('Cargando clientes')
  rejectRequest({ statusCode: 503 })
  await flushPromises()
  expect(w.get('[role="alert"]').text()).toContain('No pudimos cargar')
  clock.mockRestore()
  w.unmount()
})

test('guardar desde otro apartado invalida los datos al volver', async () => {
  let w = montar(Clientes)
  await flushPromises()
  w.unmount()
  await apiRequest('/api/clientes/1', { method: 'PUT', headers, body: { nombre: 'Nombre actualizado' } })
  $fetch.mockImplementation(async url => url === '/api/clientes' ? page([{ ...client, nombre: 'Nombre actualizado' }]) : fixture(url))
  w = montar(Clientes)
  await flushPromises()
  expect(w.text()).toContain('Nombre actualizado')
  w.unmount()
})

test('rendimiento: veinte visitas alternadas con y sin reutilización entre pantallas', async () => {
  const networkDelayMs = 20
  async function measure(reuse) {
    clearNavigationMemory()
    let requests = 0, bytes = 0
    const pending = new Set()
    $fetch.mockImplementation((url, options) => {
      requests++
      const data = fixture(url, options)
      bytes += Buffer.byteLength(JSON.stringify(data))
      const task = new Promise(resolve => setTimeout(() => resolve(data), networkDelayMs))
      pending.add(task)
      task.finally(() => pending.delete(task))
      return task
    })
    const visits = []
    for (let i = 0; i < 20; i++) {
      if (!reuse) clearNavigationMemory()
      const started = performance.now()
      const w = montar(i % 2 ? Vehiculos : Clientes)
      await Promise.all([...pending])
      await flushPromises()
      expect(w.text()).toContain(i % 2 ? 'ABC123' : 'Ana Pérez')
      visits.push(performance.now() - started)
      w.unmount()
    }
    return { requests, jsonBytes: bytes, medianVisitMs: Number(median(visits).toFixed(2)),
      medianReturnMs: Number(median(visits.slice(2)).toFixed(2)) }
  }
  const withoutReuse = await measure(false)
  const withReuse = await measure(true)
  expect(withoutReuse.requests).toBe(30)
  expect(withReuse.requests).toBe(3)
  expect(withReuse.jsonBytes).toBeLessThan(withoutReuse.jsonBytes)
  const report = { scenario: '20 visitas Clientes/Vehículos, 20 registros por página',
    environment: 'Vue montado en jsdom, API simulada; no mide Render ni Neon', networkDelayMs,
    withoutReuse, withReuse, requestsAvoidedPercent: 90 }
  mkdirSync(resolve('tmp'), { recursive: true })
  writeFileSync(resolve('tmp/navigation-performance.json'), JSON.stringify(report, null, 2) + '\n')
  console.info(JSON.stringify(report))
}, 15000)
