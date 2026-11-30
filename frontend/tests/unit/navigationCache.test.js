import { apiRequest, navigationRef, clearNavigationMemory, NAVIGATION_TTL } from '../../app/utils/navigationCache'
import { effectScope, ref } from 'vue'
import { useComprobantes } from '../../app/composables/useComprobantes'

const headers = { Authorization: 'Bearer sesion-prueba' }
beforeEach(() => { globalThis.$fetch = jest.fn().mockResolvedValue({ contenido: [{ id: 1 }], totalPaginas: 1 }) })

test('reutiliza consultas equivalentes y entrega copias independientes', async () => {
  const first = await apiRequest('/api/clientes', { headers, query: { q: 'Ana', pagina: 0 } })
  first.contenido[0].id = 99
  expect(await apiRequest('/api/clientes', { headers, query: { pagina: 0, q: 'Ana' } })).toMatchObject({ contenido: [{ id: 1 }] })
  expect($fetch).toHaveBeenCalledTimes(1)
  await apiRequest('/api/clientes', { headers, query: { pagina: 1, q: 'Ana' } })
  await apiRequest('/api/clientes', { headers: { Authorization: 'Bearer otra-sesion' }, query: { pagina: 0, q: 'Ana' } })
  expect($fetch).toHaveBeenCalledTimes(3)
})

test('al vencer el minuto renueva la información y no usa datos vencidos ante un error', async () => {
  jest.useFakeTimers()
  await apiRequest('/api/vehiculos', { headers })
  jest.advanceTimersByTime(NAVIGATION_TTL)
  $fetch.mockRejectedValueOnce({ statusCode: 503 })
  await expect(apiRequest('/api/vehiculos', { headers })).rejects.toMatchObject({ statusCode: 503 })
  await apiRequest('/api/vehiculos', { headers })
  expect($fetch).toHaveBeenCalledTimes(3)
})

test.each([false, true])('las escrituras invalidan listados incluso cuando fallan (%s)', async failure => {
  await apiRequest('/api/repuestos', { headers })
  if (failure) $fetch.mockRejectedValueOnce({ statusCode: 409 })
  await apiRequest('/api/ordenes-trabajo/1/inicio', { method: 'POST', headers }).catch(() => {})
  await apiRequest('/api/repuestos', { headers })
  expect($fetch).toHaveBeenCalledTimes(3)
})

test('una lectura anterior a una escritura no vuelve a insertar datos viejos', async () => {
  let resolveOld
  $fetch.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
  const old = apiRequest('/api/repuestos', { headers })
  await apiRequest('/api/repuestos/1/estado', { method: 'PATCH', headers })
  $fetch.mockResolvedValue({ contenido: [{ id: 2 }] })
  resolveOld({ contenido: [{ id: 1 }] })
  expect(await old).toEqual({ contenido: [{ id: 2 }] })
  expect(await apiRequest('/api/repuestos', { headers })).toEqual({ contenido: [{ id: 2 }] })
  expect($fetch).toHaveBeenCalledTimes(3)
})

test('coalesce lecturas y cancelar una pantalla no cancela a la otra', async () => {
  let finish
  $fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const controller = new AbortController()
  const first = apiRequest('/api/clientes', { headers, signal: controller.signal })
  const second = apiRequest('/api/clientes', { headers })
  controller.abort()
  await expect(first).rejects.toMatchObject({ name: 'AbortError' })
  expect($fetch.mock.calls[0][1].signal.aborted).toBe(false)
  finish({ contenido: [] })
  expect(await second).toEqual({ contenido: [] })
  expect($fetch).toHaveBeenCalledTimes(1)
})

test('salir de todas las pantallas cancela la consulta pendiente y permite reintentar', async () => {
  const controller = new AbortController()
  let finish
  $fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const request = apiRequest('/api/clientes', { headers, signal: controller.signal })
  controller.abort()
  await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  expect($fetch.mock.calls[0][1].signal.aborted).toBe(true)
  await apiRequest('/api/clientes', { headers })
  finish({ contenido: [{ id: 999 }] })
  await Promise.resolve()
  expect(await apiRequest('/api/clientes', { headers })).toMatchObject({ contenido: [{ id: 1 }] })
})

test('cambiar de sesión limpia filtros, resultados y descarta respuestas tardías', async () => {
  const filter = navigationRef('filtro', () => '')
  filter.value = 'privado'
  let finish
  $fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const request = apiRequest('/api/clientes', { headers })
  clearNavigationMemory()
  expect(filter.value).toBe('')
  expect(navigationRef('filtro', () => '').value).toBe('')
  finish({ contenido: [{ id: 999 }] })
  await expect(request).rejects.toMatchObject({ name: 'AbortError' })
  expect(await apiRequest('/api/clientes', { headers })).toMatchObject({ contenido: [{ id: 1 }] })
})

test.each([401, 403])('un rechazo de autorización (%s) elimina también los datos visibles', async statusCode => {
  const data = navigationRef('clientes', () => [])
  data.value = ['dato privado']
  $fetch.mockRejectedValueOnce({ statusCode })
  await expect(apiRequest('/api/clientes', { headers })).rejects.toMatchObject({ statusCode })
  expect(data.value).toEqual([])
})

test('health, identidad, detalles, fotos, fichas públicas y consultas anónimas no usan caché', async () => {
  for (const url of ['/api/health', '/api/auth/me', '/api/vehiculos/1', '/api/ordenes-trabajo/1/fotos/2', '/api/publico/qr/ABC']) {
    await apiRequest(url, { headers }); await apiRequest(url, { headers })
  }
  await apiRequest('/api/clientes'); await apiRequest('/api/clientes')
  expect($fetch).toHaveBeenCalledTimes(12)
})

test('limita el número de respuestas retenidas a cien', async () => {
  for (let pagina = 0; pagina <= 100; pagina++) await apiRequest('/api/clientes', { headers, query: { pagina } })
  await apiRequest('/api/clientes', { headers, query: { pagina: 100 } })
  expect($fetch).toHaveBeenCalledTimes(101)
  await apiRequest('/api/clientes', { headers, query: { pagina: 0 } })
  expect($fetch).toHaveBeenCalledTimes(102)
})

test('una búsqueda de facturación que termina después de salir no sobrescribe la pantalla nueva', async () => {
  globalThis.useAuthApi = () => ({ authorization: ref(headers) })
  const oldScope = effectScope()
  const oldPage = oldScope.run(() => useComprobantes())
  let finish
  $fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const oldRequest = oldPage.cargar({ q: 'anterior' })
  oldScope.stop()
  const newScope = effectScope()
  const newPage = newScope.run(() => useComprobantes())
  await newPage.cargar({ q: 'nuevo' })
  finish({ contenido: [{ id: 999 }], totalPaginas: 1 })
  await oldRequest
  expect(newPage.todos.value).toEqual([{ id: 1 }])
  newScope.stop()
})
