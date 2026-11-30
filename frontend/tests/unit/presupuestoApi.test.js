import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import ModalPresupuesto from '../../app/components/presupuestos/ModalPresupuesto.vue'
import EditorRepuestos from '../../app/components/common/EditorRepuestos.vue'
import ModalCompartirPresupuesto from '../../app/components/presupuestos/ModalCompartirPresupuesto.vue'
import Presupuestos from '../../app/pages/presupuestos/index.vue'
import ModalTurno from '../../app/components/agenda/ModalTurno.vue'
import { adaptarPresupuesto } from '../../app/utils/presupuestoApi'
import { inicialMayuscula } from '../../app/utils/inicialMayuscula'
import { budgetAmounts } from '../../app/utils/budgetAmounts'
import { prepararBaseDePrueba, campo, buscar } from './helpers'

const vehiculo = { id: 10, clienteId: 1, clienteNombre: 'Ana Pérez', marca: 'Toyota', modelo: 'Hilux', patente: 'ABC123', anio: 2020, activo: true, kilometraje: 5000 }
const cliente = { id: 1, nombre: 'Ana Pérez', documento: '30123456', telefono: '1123456789', email: '', activo: true }
const presupuesto = {
  id: 20, clienteId: 1, vehiculoId: 10, fecha: '2026-11-17', descripcion: 'Revisar frenos',
  estado: 'PENDIENTE', manoObra: 100, porcentajeIva: 10.5, totalRepuestos: 25,
  subtotal: 125, montoIva: 13.13, total: 138.13, tiposTrabajo: ['OTRO'],
  turnoId: null, ordenId: null, clienteNombre: 'Ana Pérez', marca: 'Toyota', modelo: 'Hilux', patente: 'ABC123',
  items: [{ renglon: 1, repuestoId: null, descripcion: 'Insumo', cantidad: 0.5, precioUnitario: 50, subtotal: 25 }],
}

let db
beforeEach(() => {
  db = prepararBaseDePrueba().db
  Object.assign(globalThis, {
    inicialMayuscula, budgetAmounts,
    useAuthApi: () => ({
      authorization: ref({ Authorization: 'Bearer prueba' }),
      user: ref({ id: 1, tallerId: 1 }), workshopName: ref('Taller real'),
      puedeAdministrar: ref(true),
    }),
    useWorkshopDay: () => ({ today: ref('2026-11-17') }),
    useRoute: () => ({ query: {} }),
    useListView: () => ref('cards'),
    $fetch: jest.fn(async (url, options = {}) => {
      if (url === '/api/vehiculos') return { contenido: [vehiculo], totalPaginas: 1 }
      if (url === '/api/vehiculos/10') return vehiculo
      if (url === '/api/clientes') return { contenido: [cliente], totalPaginas: 1 }
      if (url === '/api/clientes/1') return { ...cliente, nombre: 'Cliente API real', calle: 'San Martín', altura: 123 }
      if (url === '/api/talleres/1') return { nombre: 'Taller API', calle: 'Roca', altura: 456, telefono: '1123456789' }
      if (url === '/api/repuestos') return { contenido: [], totalPaginas: 1 }
      if (url === '/api/presupuestos' && options.method === 'POST') return presupuesto
      if (url === '/api/presupuestos') return { contenido: [presupuesto], totalPaginas: 1 }
      if (url === '/api/presupuestos/20/estado') return { ...presupuesto, estado: options.body.estado }
      if (url === '/api/presupuestos/20') return presupuesto
      if (url === '/api/turnos/disponibilidad') return { vehiculoConTurno: false, conflictos: [] }
      if (url === '/api/turnos' && options.method === 'POST') return {
        id: 30, vehiculoId: 10, presupuestoId: 20, ordenId: 40,
        fecha: options.body.fecha, horaInicio: options.body.horaInicio, horaFin: null,
        motivoVisita: options.body.motivoVisita, estado: 'PROGRAMADO',
        marca: 'Toyota', modelo: 'Hilux', patente: 'ABC123', clienteNombre: 'Ana Pérez',
      }
      throw new Error('Ruta inesperada ' + url)
    }),
  })
})

async function formulario(budget, editor = true) {
  const wrapper = mount(ModalPresupuesto, {
    props: { open: false, budget },
    global: { stubs: { CommonEditorRepuestos: editor, CommonFormatoInvalido: true, CommonBrandLogo: true } },
  })
  await wrapper.setProps({ open: true })
  await flushPromises()
  return wrapper
}

test('busca clientes en la API tras 300 ms y no ofrece resultados de un texto anterior', async () => {
  const wrapper = await formulario()
  jest.useFakeTimers()
  const consultas = () => $fetch.mock.calls.filter(([url, options]) => url === '/api/clientes' && options?.query?.q)
  const input = wrapper.get('#presupuesto-cliente')
  await input.setValue('A')
  await jest.advanceTimersByTimeAsync(200)
  await input.setValue('Ana')
  await jest.advanceTimersByTimeAsync(299)
  expect(consultas()).toHaveLength(0)
  expect(wrapper.text()).toContain('Buscando clientes…')
  expect(wrapper.find('.target-result-item').exists()).toBe(false)
  await jest.advanceTimersByTimeAsync(1)
  expect(consultas()).toHaveLength(1)
  expect(consultas()[0][1].query).toEqual({ q: 'Ana', activo: true, tamano: 20 })
  expect(wrapper.get('.target-result-item').text()).toContain('Ana Pérez')
  await input.setValue('Luis')
  expect(wrapper.find('.target-result-item').exists()).toBe(false)
  await input.setValue('')
  await jest.advanceTimersByTimeAsync(300)
  expect(consultas()).toHaveLength(1)
  expect(wrapper.find('.target-results-list').exists()).toBe(false)
})

test('el IVA se elige del catálogo y ya no es un campo numérico libre', async () => {
  const wrapper = await formulario()
  const iva = campo(wrapper, 'IVA (%)')
  expect(iva.element.tagName).toBe('SELECT')
  expect(iva.findAll('option').map(option => option.text())).toEqual(['0%', '10,5%', '21%'])
})

test('presupuesto busca solo compatibles y conserva un repuesto histórico sin ofrecerlo nuevamente', async () => {
  const original = $fetch
  const repuesto = (id, descripcion) => ({ id, descripcion, marca: 'Marca', codigoOem: `F-${id}`, activo: true, precioPublico: 100, stock: 5 })
  globalThis.$fetch = jest.fn((url, options) => {
    if (url === '/api/repuestos') return Promise.resolve({ contenido: [repuesto(8, 'Filtro compatible')], totalPaginas: 1 })
    if (url === '/api/repuestos/7') return Promise.resolve(repuesto(7, 'Filtro anterior'))
    return original(url, options)
  })
  const budget = adaptarPresupuesto({ ...presupuesto, items: [{ renglon: 1, repuestoId: 7, descripcion: 'Filtro anterior', cantidad: 1, precioUnitario: 80, subtotal: 80 }] })
  const wrapper = await formulario(budget, EditorRepuestos)
  expect($fetch).toHaveBeenCalledWith('/api/repuestos', expect.objectContaining({ query: expect.objectContaining({ vehiculoId: 10, activo: true }) }))
  expect(wrapper.get('.parts-table').text()).toContain('Filtro anterior')
  await buscar(wrapper, '.part-search-input', 'Filtro')
  expect(wrapper.get('.parts-suggestions-table').text()).toContain('Filtro compatible')
  expect(wrapper.get('.parts-suggestions-table').text()).not.toContain('Filtro anterior')
})

test('al cambiar vehículo descarta el catálogo pendiente del vehículo anterior', async () => {
  const original = $fetch
  let terminarAnterior
  let signalAnterior
  globalThis.$fetch = jest.fn((url, options) => {
    if (url === '/api/vehiculos') return Promise.resolve({ contenido: [vehiculo, { ...vehiculo, id: 11, patente: 'XYZ789' }], totalPaginas: 1 })
    if (url === '/api/repuestos') {
      if (options.query.vehiculoId === 10) {
        signalAnterior = options.signal
        return new Promise(resolve => { terminarAnterior = resolve })
      }
      return Promise.resolve({ contenido: [{ id: 9, descripcion: 'Para XYZ', activo: true }], totalPaginas: 1 })
    }
    return original(url, options)
  })
  const wrapper = await formulario(adaptarPresupuesto(presupuesto), EditorRepuestos)
  expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true)
  await wrapper.get('[aria-label="Quitar vehículo"]').trigger('click')
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await buscar(wrapper, '#presupuesto-vehiculo', 'XYZ')
  await wrapper.get('.target-result-item').trigger('click')
  await flushPromises()
  expect(signalAnterior.aborted).toBe(true)
  const editor = () => wrapper.findComponent(EditorRepuestos)
  expect(editor().props('searchParts').map(p => p.id)).toEqual([9])
  terminarAnterior({ contenido: [{ id: 8, descripcion: 'Para ABC', activo: true }], totalPaginas: 1 })
  await flushPromises()
  expect(editor().props('searchParts').map(p => p.id)).toEqual([9])
  expect(wrapper.get('button[type="submit"]').element.disabled).toBe(false)
})

test('crea por API con un vehículo real y permite presupuesto solo de mano de obra', async () => {
  const wrapper = await formulario()
  await buscar(wrapper, '#presupuesto-cliente', 'Ana')
  await wrapper.get('.target-result-item').trigger('click')
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await wrapper.get('.target-result-item').trigger('click')
  await wrapper.findAll('button').find(button => button.text() === 'Otro trabajo').trigger('click')
  await campo(wrapper, 'Detalle del trabajo').setValue('Revisar frenos')
  await campo(wrapper, 'Mano de obra').setValue('100')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos', expect.objectContaining({
    method: 'POST', body: {
      clienteId: 1, vehiculoId: 10, descripcion: 'Revisar frenos', manoObra: 100,
      porcentajeIva: 21, tiposTrabajo: ['OTRO'], items: [],
    },
  }))
  expect(db.value.quotes).toHaveLength(0)
  expect(wrapper.emitted('created')[0][0].total).toBe(138.13)
})

test('Service y Distribución autocompletan el detalle del presupuesto sin pisar una descripción propia', async () => {
  const wrapper = await formulario()
  await buscar(wrapper, '#presupuesto-cliente', 'Ana')
  await wrapper.get('.target-result-item').trigger('click')
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await wrapper.get('.target-result-item').trigger('click')
  const trabajo = campo(wrapper, 'Detalle del trabajo')
  const seleccionar = nombre => wrapper.findAll('button').find(button => button.text() === nombre).trigger('click')
  await seleccionar('Service')
  expect(trabajo.element.value).toBe('Service de mantenimiento')
  await seleccionar('Distribución')
  expect(trabajo.element.value).toBe('Service de mantenimiento / Cambio de distribución')
  await seleccionar('Service')
  expect(trabajo.element.value).toBe('Cambio de distribución')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos', expect.objectContaining({ method: 'POST',
    body: expect.objectContaining({ descripcion: 'Cambio de distribución', tiposTrabajo: ['DISTRIBUCION'] }),
  }))
  await trabajo.setValue('Reemplazar correa y bomba según revisión')
  await seleccionar('Service')
  expect(trabajo.element.value).toBe('Reemplazar correa y bomba según revisión')
})

test('cambiar tipos de un presupuesto existente conserva el detalle guardado', async () => {
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  await wrapper.findAll('button').find(button => button.text() === 'Service').trigger('click')
  expect(campo(wrapper, 'Detalle del trabajo').element.value).toBe('Revisar frenos')
})

test('permite buscar primero el vehículo, completa su cliente y limpia ambas elecciones con la cruz del cliente', async () => {
  const wrapper = await formulario()
  expect(wrapper.get('#presupuesto-vehiculo').element.disabled).toBe(false)
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await wrapper.get('#presupuesto-vehiculo').setValue('ABC')
  await new Promise(resolve => setTimeout(resolve, 320))
  await flushPromises()
  await wrapper.get('.target-result-item').trigger('click')
  expect(wrapper.get('[aria-label="Quitar cliente"]').element.parentElement.textContent).toContain('Ana Pérez')
  expect(wrapper.get('[aria-label="Quitar vehículo"]').exists()).toBe(true)
  await wrapper.get('[aria-label="Quitar vehículo"]').trigger('click')
  expect(wrapper.find('[aria-label="Quitar cliente"]').exists()).toBe(true)
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await wrapper.get('.target-result-item').trigger('click')
  await wrapper.get('[aria-label="Quitar cliente"]').trigger('click')
  expect(wrapper.find('[aria-label="Quitar vehículo"]').exists()).toBe(false)
  expect(wrapper.get('#presupuesto-cliente').element.value).toBe('')
  expect(wrapper.get('button[type="submit"]').element.disabled).toBe(true)
})

test('edita por PUT preservando el IVA y las cantidades decimales del presupuesto', async () => {
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  await campo(wrapper, 'Detalle del trabajo').setValue('Revisar frenos y luces')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos/20', expect.objectContaining({
    method: 'PUT', body: expect.objectContaining({
      porcentajeIva: 10.5,
      items: [{ repuestoId: null, descripcion: 'Insumo', cantidad: 0.5, precioUnitario: 50 }],
    }),
  }))
  expect(wrapper.emitted('updated')).toHaveLength(1)
})

test.each([true, false])('edita con el solicitante original tras transferir el vehículo (cliente listado: %s)', async listado => {
  const originalFetch = $fetch.getMockImplementation()
  $fetch.mockImplementation(async (url, options) => {
    if (url === '/api/vehiculos') return { contenido: [{ ...vehiculo, clienteId: 2, clienteNombre: 'Nuevo titular' }], totalPaginas: 1 }
    if (url === '/api/clientes') return { contenido: [
      ...(listado ? [cliente] : []), { ...cliente, id: 2, nombre: 'Nuevo titular' },
    ], totalPaginas: 1 }
    if (url === '/api/clientes/1') return cliente
    return originalFetch(url, options)
  })
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  const seleccion = wrapper.get('[aria-label="Quitar cliente"]').element.parentElement.textContent
  expect(seleccion).toContain('Ana Pérez')
  expect(seleccion).not.toContain('Nuevo titular')
  await campo(wrapper, 'Detalle del trabajo').setValue('Actualizar trabajo')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos/20', expect.objectContaining({
    method: 'PUT', body: expect.objectContaining({ clienteId: 1, vehiculoId: 10 }),
  }))
  expect(wrapper.emitted('updated')).toHaveLength(1)
})

test('al cambiar el vehículo durante la edición usa el titular del vehículo elegido', async () => {
  const otroVehiculo = { ...vehiculo, id: 11, clienteId: 2, clienteNombre: 'Nuevo titular', patente: 'XYZ789' }
  const titularActual = { id: 2, nombre: 'Nuevo titular', documento: '23456789', telefono: '2994444555', email: '', activo: true }
  const fetchOriginal = $fetch
  globalThis.$fetch = jest.fn((url, options) => {
    if (url === '/api/vehiculos') return Promise.resolve({ contenido: [vehiculo, otroVehiculo], totalPaginas: 1 })
    if (url === '/api/clientes') return Promise.resolve({ contenido: [cliente, titularActual].filter(c => !options?.query?.q || c.nombre.includes(options.query.q)), totalPaginas: 1 })
    return fetchOriginal(url, options)
  })
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  await wrapper.get('[aria-label="Quitar cliente"]').trigger('click')
  await buscar(wrapper, '#presupuesto-cliente', 'Nuevo')
  await wrapper.get('.target-result-item').trigger('click')
  await wrapper.get('#presupuesto-vehiculo').trigger('focus')
  await wrapper.get('.target-result-item').trigger('click')
  await flushPromises()
  expect(wrapper.get('[aria-label="Quitar cliente"]').element.parentElement.textContent).toContain('Nuevo titular')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos/20', expect.objectContaining({
    method: 'PUT', body: expect.objectContaining({ clienteId: 2, vehiculoId: 11 }),
  }))
})

test('rechaza importes negativos antes de enviar el presupuesto', async () => {
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  await campo(wrapper, 'Mano de obra').setValue('-1')
  await wrapper.get('form').trigger('submit')
  expect(wrapper.text()).toContain('Formato inválido')
  expect($fetch.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false)
})

test.each([[99999999.99, true], [100000000, false]])('mano de obra de %s respeta el límite de ocho dígitos', async (importe, valido) => {
  const wrapper = await formulario(adaptarPresupuesto(presupuesto))
  await campo(wrapper, 'Mano de obra').setValue(String(importe))
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(valido)
  expect(campo(wrapper, 'Mano de obra').attributes('aria-invalid')).toBe(String(!valido))
})

test('la pantalla lista datos remotos y anula mediante PATCH conservando el historial', async () => {
  // "Anular" sólo se ofrece para presupuestos aceptados; el fixture base es PENDIENTE.
  const fetchOriginal = $fetch
  globalThis.$fetch = jest.fn((url, options) => url === '/api/presupuestos'
    ? Promise.resolve({ contenido: [{ ...presupuesto, estado: 'ACEPTADO' }], totalPaginas: 1 })
    : fetchOriginal(url, options))
  const wrapper = mount(Presupuestos, {
    global: { stubs: {
      PresupuestosModalPresupuesto: true, PresupuestosModalCompartirPresupuesto: true, AgendaModalTurno: true,
      CommonModalDialog: { template: '<section><slot /></section>' },
    } },
  })
  await flushPromises()
  expect(wrapper.text()).toContain('Toyota Hilux')
  expect(wrapper.text()).toContain('Ana Pérez')
  expect($fetch.mock.calls.filter(([url, options]) => url === '/api/presupuestos' && options?.query?.tamano === 20)).toHaveLength(1)
  expect($fetch.mock.calls.some(([url]) => /^\/api\/presupuestos\/\d+$/.test(url))).toBe(false)
  await wrapper.findAll('button').find(button => button.text() === 'Anular').trigger('click')
  await wrapper.findAll('button').find(button => button.text() === 'Confirmar').trigger('click')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos/20/estado', expect.objectContaining({
    method: 'PATCH', body: { estado: 'ANULADO' },
  }))
})

test('pagina resúmenes sin descargar detalles y muestra el titular propio de cada presupuesto', async () => {
  const fetchOriginal = $fetch
  globalThis.$fetch = jest.fn((url, options) => url === '/api/presupuestos' ? Promise.resolve({ contenido: [{ ...presupuesto, clienteNombre: 'Titular anterior' }, { ...presupuesto, id: 21, clienteId: 2, clienteNombre: 'Titular actual' }], totalPaginas: 2, totalElementos: 22 }) : fetchOriginal(url, options))
  const wrapper = mount(Presupuestos, { global: { stubs: { PresupuestosModalPresupuesto: true, PresupuestosModalCompartirPresupuesto: true, AgendaModalTurno: true } } })
  await flushPromises()
  const cards = wrapper.findAll('.quote-card')
  expect(cards[0].text()).toContain('Titular anterior')
  expect(cards[0].text()).not.toContain('Titular actual')
  expect(cards[1].text()).toContain('Titular actual')
  expect($fetch.mock.calls.filter(([url, options]) => url === '/api/presupuestos' && options?.query?.tamano === 20)).toHaveLength(1)
  await wrapper.findAll('button').find(b => b.text() === 'Siguiente').trigger('click')
  await flushPromises()
  expect($fetch).toHaveBeenLastCalledWith('/api/presupuestos', expect.objectContaining({ query: expect.objectContaining({ pagina: 1, tamano: 20 }) }))
})

test('avisa sobre repuestos archivados y no permite guardar la edición', async () => {
  const fetchOriginal = $fetch
  globalThis.$fetch = jest.fn((url, options) => url === '/api/repuestos/7' ? Promise.resolve({ id: 7, descripcion: 'Filtro archivado', activo: false }) : fetchOriginal(url, options))
  const budget = adaptarPresupuesto({ ...presupuesto, items: [{ renglon: 1, repuestoId: 7, descripcion: 'Filtro archivado', cantidad: 1.5, precioUnitario: 100, subtotal: 150 }] })
  const wrapper = await formulario(budget)
  expect(wrapper.text()).toContain('incluye repuestos archivados: Filtro archivado')
  await campo(wrapper, 'Detalle del trabajo').setValue('Descripción corregida')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.text()).toContain('incluye repuestos archivados. Quitá o reemplazá esos renglones para poder guardar')
  expect($fetch).not.toHaveBeenCalledWith('/api/presupuestos/20', expect.objectContaining({ method: 'PUT' }))
  expect(wrapper.emitted('updated')).toBeUndefined()
})

test('agendar desde un presupuesto vincula su ID y permite dejar el fin vacío', async () => {
  const wrapper = mount(ModalTurno, {
    props: { open: false, budget: adaptarPresupuesto(presupuesto), defaultDate: '2099-01-01' },
    global: { stubs: { CommonDatePicker: true } },
  })
  await wrapper.setProps({ open: true })
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/turnos', expect.objectContaining({
    method: 'POST', body: expect.objectContaining({
      clienteId: 1, vehiculoId: 10, presupuestoId: 20, horaFin: null, motivoVisita: 'Revisar frenos',
    }),
  }))
  expect(wrapper.emitted('created')[0][0].budgetId).toBe(20)
})

test('el detalle recibe los datos reales del cliente, del taller y el IVA guardado para imprimir', async () => {
  const wrapper = mount(Presupuestos, {
    global: { stubs: {
      PresupuestosModalPresupuesto: true, AgendaModalTurno: true,
      PresupuestosModalCompartirPresupuesto: {
        name: 'DetallePresupuesto',
        props: ['open', 'budget'],
        template: '<section />',
      },
    } },
  })
  await flushPromises()
  await wrapper.findAll('button').find(button => button.text() === 'Ver detalle').trigger('click')
  await flushPromises()
  const detail = wrapper.getComponent({ name: 'DetallePresupuesto' })
  expect(detail.props('open')).toBe(true)
  expect(detail.props('budget')).toEqual(expect.objectContaining({
    cliente: expect.objectContaining({ name: 'Cliente API real', address: 'San Martín 123' }),
    taller: expect.objectContaining({ nombre: 'Taller API' }),
    registro: expect.objectContaining({ porcentajeIva: 10.5 }),
  }))
})

test('el documento carga el taller real cuando el presupuesto no lo trae', async () => {
  const budget = {
    ...adaptarPresupuesto(presupuesto),
    cliente: { name: 'Ana Pérez', phone: '1123456789', email: '', address: '' },
    vehiculo: { brand: 'Toyota', model: 'Hilux', engine: '2.8 TDI', plate: 'ABC123', version: 'SRV' },
  }
  const wrapper = mount(ModalCompartirPresupuesto, {
    props: { open: true, budget },
    global: { stubs: {
      CommonModalDialog: { template: '<div><slot /></div>' },
      CommonDocumentPreview: { template: '<div><slot /></div>' },
    } },
  })
  await flushPromises()
  expect(wrapper.get('.workshop-title').text()).toBe('TALLER API')
})

test('el filtro de estados usa botones segmentados y Anulado tiene la letra roja', async () => {
  globalThis.$fetch = jest.fn((url, options = {}) => url === '/api/presupuestos'
    ? Promise.resolve({
        contenido: options.query?.estado === 'ANULADO'
          ? [{ ...presupuesto, id: 22, estado: 'ANULADO' }, { ...presupuesto, id: 21, estado: 'RECHAZADO' }]
          : [presupuesto],
        totalPaginas: 1, totalElementos: 2,
      })
    : Promise.resolve({}))
  const wrapper = mount(Presupuestos, {
    global: { stubs: {
      PresupuestosModalPresupuesto: true, PresupuestosModalCompartirPresupuesto: true, AgendaModalTurno: true,
    } },
  })
  await flushPromises()
  expect(wrapper.findAll('.toolbar-left-group .status-filters button').map(b => b.text().replace(/\d+$/, '').trim())).toEqual(['Pendientes', 'Aceptados', 'Todos'])
  expect(wrapper.find('.toolbar-left-group .list-view-switch').exists()).toBe(true)
  const badges = wrapper.findAll('.quote-card .badge')
  expect(badges).toHaveLength(1)
  expect(badges[0].classes()).toContain('neutral')
  await wrapper.findAll('button').find(b => b.text().includes('Anulados')).trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.quote-card .badge')).toHaveLength(2)
  for (const badge of wrapper.findAll('.quote-card .badge')) {
    expect(badge.classes()).toContain('anulado')
    expect(badge.text()).toBe('Anulado')
  }
  await wrapper.findAll('button').find(b => b.text().includes('Activos')).trigger('click')
  await flushPromises()
  await wrapper.findAll('.status-filters button')[0].trigger('click')
  await flushPromises()
  expect(globalThis.$fetch).toHaveBeenLastCalledWith('/api/presupuestos', expect.objectContaining({ query: expect.objectContaining({ estado: 'PENDIENTE' }) }))
})

test('después de rechazar aparece en Anulados, tanto en tarjetas como en tabla', async () => {
  let estado = 'PENDIENTE'
  const original = $fetch
  $fetch.mockImplementation((url, options = {}) => {
    if (url === '/api/presupuestos/20/estado' && options.method === 'PATCH') {
      estado = options.body.estado
      return Promise.resolve({ ...presupuesto, estado })
    }
    if (url === '/api/presupuestos') {
      const filtro = options.query?.estado
      const visible = filtro === 'ANULADO' ? estado === 'RECHAZADO' : filtro ? estado === filtro : estado !== 'RECHAZADO'
      return Promise.resolve({ contenido: visible ? [{ ...presupuesto, estado }] : [], totalPaginas: visible ? 1 : 0, totalElementos: visible ? 1 : 0 })
    }
    return original(url, options)
  })
  const wrapper = mount(Presupuestos, { global: { stubs: {
    CommonModalDialog: { template: '<section><slot /></section>' },
    PresupuestosModalPresupuesto: true, PresupuestosModalCompartirPresupuesto: true, AgendaModalTurno: true,
  } } })
  await flushPromises()
  await wrapper.findAll('button').find(b => b.text() === 'Rechazar').trigger('click')
  await wrapper.findAll('button').find(b => b.text() === 'Confirmar').trigger('click')
  await flushPromises()
  expect($fetch).toHaveBeenCalledWith('/api/presupuestos/20/estado', expect.objectContaining({ method: 'PATCH', body: { estado: 'RECHAZADO' } }))
  expect(wrapper.findAll('.quote-card')).toHaveLength(0)
  await wrapper.findAll('button').find(b => b.text().includes('Anulados')).trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.quote-card')).toHaveLength(1)
  expect(wrapper.get('.quote-card .badge').text()).toBe('Anulado')
  await wrapper.get('[title="Ver en formato tabla"]').trigger('click')
  expect(wrapper.findAll('.budget-table tbody tr')).toHaveLength(1)
  expect(wrapper.get('.budget-table .badge').text()).toBe('Anulado')
})

test.each([['2099-12-31', true], ['2000-01-01', false]])('muestra fecha y hora solo para turno futuro %s', async (turnoFecha, visible) => {
  const fetchOriginal = globalThis.$fetch
  globalThis.$fetch = jest.fn((url, options) => url === '/api/presupuestos'
    ? Promise.resolve({ contenido: [{ ...presupuesto, estado: 'ACEPTADO', turnoId: 30, turnoFecha, turnoHora: '10:30:00' }], totalPaginas: 1 })
    : fetchOriginal(url, options))
  const wrapper = mount(Presupuestos, { global: { stubs: { CommonModalDialog: true, PresupuestosModalPresupuesto: true, PresupuestosModalCompartirPresupuesto: true, AgendaModalTurno: true, NuxtLink: { template: '<a><slot /></a>' } } } })
  await flushPromises()
  const turno = wrapper.find('.quote-card .budget-appointment-pill')
  expect(turno.exists()).toBe(visible)
  if (visible) { expect(turno.text()).toContain('31/12/2099'); expect(turno.text()).toContain('10:30'); expect(turno.text()).not.toContain('#30') }
  wrapper.unmount()
})
