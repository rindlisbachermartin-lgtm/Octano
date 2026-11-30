// Captura la interfaz real con respuestas ficticias, solo en un navegador de pruebas aislado.
// Ejecutar desde frontend después de npm run build. No consulta ni modifica bases de datos.
import { spawn } from 'node:child_process'
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'

const origin = 'http://127.0.0.1:3178'
const debug = 'http://127.0.0.1:9228'
const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
const nombres = ['Ana Torres', 'Lucas Medina', 'Sofía Acosta', 'Diego Ríos', 'Carla Molina', 'Pablo Vega']
const clientes = nombres.map((nombre, i) => ({ id: i + 1, nombre, documento: `3000000${i}`, telefono: '011 4000-0000', email: `cliente${i + 1}@example.com`, calle: 'Av. del Taller', altura: 100 + i, condicionIvaId: 1, activo: true }))
const vehiculos = [['Volkswagen','Golf','1.6 MSI','AB123CD'],['Toyota','Hilux','2.8 TDI','AC456EF'],['Peugeot','208','1.6 VTi','AD789GH'],['Ford','Focus','2.0 SE','AE234JK'],['Renault','Sandero','1.6','AF567LM'],['Audi','A4','1.9 TDI','AG890NP']]
  .map(([marca, modelo, version, patente], i) => ({ id: i + 1, clienteId: i + 1, clienteNombre: nombres[i], marcaId: i + 1, modeloId: i + 1, versionId: null, marca, modelo, version, patente, anio: 2018 + i % 5, kilometraje: 68450 + i * 12500, activo: true, codigoQr: `OCT-EJEMPLO-${i + 1}` }))
const repuestos = ['Filtro de aceite','Pastillas de freno','Kit de distribución','Filtro de aire','Refrigerante','Correa poli V'].map((descripcion, i) => ({ id: i + 1, codigoOem: `REP-${101 + i}`, descripcion, marca: ['Bosch','Ferodo','SKF','Mann','Total','Gates'][i], precioCosto: 12000 + i * 8000, margen: 30, precioPublico: (12000 + i * 8000) * 1.3, stock: [0,1,8,12,16,5][i], stockMinimo: 3, activo: true }))
const ordenes = vehiculos.map((v, i) => ({ ...v, id: 1048 - i, vehiculoId: v.id, mecanicoId: i % 2 + 1, mecanicoNombre: i % 2 ? 'Santiago' : 'Nicolás', estado: ['EN_PROCESO','EN_PROCESO','EN_ESPERA','FINALIZADO','PENDIENTE_INGRESO','EN_PROCESO'][i], descripcion: ['Service de mantenimiento','Cambio de pastillas de freno','Diagnóstico de motor','Cambio de distribución','Revisión general','Service y distribución'][i], tiposTrabajo: i === 3 ? ['DISTRIBUCION'] : ['SERVICE'], indicaciones: '', diagnostico: '', observacionesMecanico: '', filtros: [], aceite: '', manoObra: 65000, porcentajeIva: 21, fechaCreacion: `${hoy}T11:00:00Z`, finFecha: i === 3 ? `${hoy}T14:00:00Z` : null, turnoId: null, presupuestoId: null }))
const turnos = vehiculos.slice(0, 4).map((v, i) => ({ ...v, id: i + 1, vehiculoId: v.id, presupuestoId: null, ordenId: 1048 - i, fecha: hoy, horaInicio: ['08:00:00','09:30:00','11:00:00','14:00:00'][i], horaFin: ['09:00:00','10:30:00','12:00:00','15:00:00'][i], motivoVisita: ordenes[i].descripcion, estado: i === 0 ? 'CONFIRMADO' : 'PROGRAMADO' }))
const presupuestos = vehiculos.map((v, i) => ({ ...v, id: 32 - i, vehiculoId: v.id, fecha: hoy, descripcion: ordenes[i].descripcion, tiposTrabajo: ordenes[i].tiposTrabajo, manoObra: 65000, porcentajeIva: 21, totalRepuestos: 48000, subtotal: 113000, montoIva: 23730, total: 136730, estado: i < 2 ? 'ACEPTADO' : 'PENDIENTE', ordenId: i < 2 ? ordenes[i].id : null, turnoId: null, turnoFecha: null, turnoHora: null }))
const comprobantes = vehiculos.slice(0, 4).map((v, i) => ({ ...v, id: 81 - i, ordenId: ordenes[i].id, vehiculoId: v.id, descripcion: ordenes[i].descripcion, fecha: hoy, estado: i === 0 ? 'EMITIDO' : 'COBRADO', numero: 81 - i, tipo: 'C', puntoVenta: 3, total: 136730, pagado: i === 0 ? 0 : 136730, saldo: i === 0 ? 136730 : 0 }))
const pagina = (contenido) => ({ contenido, pagina: 0, tamano: 100, totalElementos: contenido.length, totalPaginas: 1 })
const filtrar = (rows, url) => pagina(rows.filter(row => !url.searchParams.get('estado') || row.estado === url.searchParams.get('estado')))
function respuesta(url) {
  const path = url.pathname
  if (path === '/api/health') return { status: 'UP' }
  if (path === '/api/auth/me') return { id: 1, email: 'taller@example.com', rol: 'ADMIN', tallerId: 1, mecanicoId: null, activo: true }
  if (path === '/api/talleres/1') return { nombre: 'Taller Central', condicionIva: { id: 1, nombre: 'Responsable Monotributo' } }
  if (path === '/api/condiciones-iva') return [{ id: 1, nombre: 'Responsable Monotributo' }]
  if (path === '/api/aliquotas-iva') return [{ id: 1, porcentaje: 0 }, { id: 2, porcentaje: 21 }]
  if (path === '/api/catalogo/marcas') return vehiculos.map(v => ({ id: v.marcaId, nombre: v.marca }))
  if (path === '/api/clientes') return pagina(clientes)
  if (path === '/api/vehiculos') return pagina(vehiculos)
  if (/^\/api\/vehiculos\/\d+$/.test(path)) return vehiculos.find(v => v.id === Number(path.split('/').at(-1)))
  if (path === '/api/codigos-qr') return pagina([])
  if (path.startsWith('/api/codigos-qr/')) return { codigo: path.split('/').at(-1), estado: 'ASIGNADO', vehiculoId: 1, urlPublica: `${origin}/qr/${path.split('/').at(-1)}` }
  if (path === '/api/repuestos') return pagina(url.searchParams.get('stockBajo') === 'true' ? repuestos.slice(0, 2) : repuestos)
  if (path === '/api/ordenes-trabajo') return filtrar(ordenes, url)
  if (path === '/api/turnos') return filtrar(turnos, url)
  if (path === '/api/presupuestos') return filtrar(presupuestos, url)
  if (path === '/api/comprobantes') return filtrar(comprobantes, url)
  if (path === '/api/comprobantes/ordenes-pendientes') return pagina(ordenes.slice(3, 5).map(o => ({ ...o, ordenId: o.id, total: 136730, finalizadaEn: o.finFecha })))
  if (path === '/api/mecanicos') return pagina([{ id: 1, nombre: 'Nicolás', apellido: 'García', activo: true }, { id: 2, nombre: 'Santiago', apellido: 'Pérez', activo: true }])
  if (path === '/api/reportes/resumen') return { periodo: { desde: hoy, hasta: hoy }, ingresos: 568000, cantidadCobros: 8, comprobantesPorCobrar: { cantidad: 2, importe: 136730 }, ingresosPorConcepto: { repuestos: 198800, trabajos: 369200 } }
  throw new Error(`Falta un fixture para ${path}`)
}

async function esperar(url) {
  for (let i = 0; i < 100; i++) { try { const r = await fetch(url); if (r.ok) return r } catch {} await delay(200) }
  throw new Error(`No inició ${url}`)
}
let sequence = 0
const pendientes = new Map()
const eventos = new Map()
let ws
function comando(method, params = {}) {
  const id = ++sequence
  return new Promise((resolve, reject) => { pendientes.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) })
}
const fallos = []
await mkdir('tmp', { recursive: true })
const perfil = await mkdtemp(resolve('tmp/auth-preview-'))
const servidor = spawn(process.execPath, ['.output/server/index.mjs'], { env: { ...process.env, NITRO_HOST: '127.0.0.1', NITRO_PORT: '3178', NUXT_BACKEND_URL: 'http://127.0.0.1:1' }, stdio: 'ignore', windowsHide: true })
const navegador = spawn(process.env.PREVIEW_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9228', `--user-data-dir=${perfil}`, 'about:blank'], { stdio: 'ignore', windowsHide: true })
try {
  await esperar(origin)
  const tabs = await (await esperar(`${debug}/json/list`)).json()
  ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
  ws.onmessage = ({ data }) => {
    const mensaje = JSON.parse(data)
    if (mensaje.id) { const p = pendientes.get(mensaje.id); pendientes.delete(mensaje.id); mensaje.error ? p?.reject(new Error(JSON.stringify(mensaje.error))) : p?.resolve(mensaje.result) }
    else eventos.get(mensaje.method)?.(mensaje.params)
  }
  await comando('Page.enable')
  await comando('Runtime.enable')
  await comando('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  await comando('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.pathname === '/login') sessionStorage.removeItem('octano-api-session'); else sessionStorage.setItem('octano-api-session', JSON.stringify({token:'preview-fixture-session',expiresAt:Date.now()+3600000})); localStorage.setItem('octano-theme','dark');` })
  eventos.set('Fetch.requestPaused', async ({ requestId, request }) => {
    try { await comando('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(respuesta(new URL(request.url)))).toString('base64') }) }
    catch (error) { fallos.push(error.message); await comando('Fetch.fulfillRequest', { requestId, responseCode: 500, body: Buffer.from('{}').toString('base64') }) }
  })
  await comando('Fetch.enable', { patterns: [{ urlPattern: `${origin}/api/*` }] })
  await mkdir('public/auth', { recursive: true })
  for (const [nombre, ruta] of [['dashboard','/'], ['agenda','/agenda'], ['ordenes','/ordenes'], ['clientes','/clientes'], ['vehiculos','/vehiculos'], ['inventario','/inventario'], ['presupuestos','/presupuestos'], ['facturacion','/facturacion']]) {
    await comando('Page.navigate', { url: origin + ruta })
    let texto = ''
    for (let i = 0; i < 80; i++) {
      await delay(150)
      const r = await comando('Runtime.evaluate', { expression: 'document.body.innerText', returnByValue: true })
      texto = r.result.value || ''
      if (texto.includes('taller@example.com') && !/Cargando|Consultando|Restaurando/.test(texto)) break
    }
    await comando('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))', awaitPromise: true })
    assert.ok(!texto.includes('No pudimos') && !texto.includes('No se pudieron'), `Error en ${ruta}: ${texto}`)
    assert.ok(texto.includes('taller@example.com'), `No se cargó ${ruta}: ${texto}`)
    assert.equal(fallos.length, 0, fallos.join('\n'))
    const screenshot = await comando('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(`public/auth/${nombre}-preview.png`, Buffer.from(screenshot.data, 'base64'))
    console.log(`Capturada ${nombre}`)
  }
  if (process.env.PREVIEW_QR_CHECK === '1') {
    await comando('Page.navigate', { url: origin + '/vehiculos' })
    for (let i = 0; i < 80; i++) {
      await delay(150)
      const ready = await comando('Runtime.evaluate', { expression: `!!Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Gestionar QR')`, returnByValue: true })
      if (ready.result.value) break
    }
    await comando('Runtime.evaluate', { expression: `Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Gestionar QR').click()` })
    for (let i = 0; i < 80; i++) {
      await delay(150)
      const ready = await comando('Runtime.evaluate', { expression: `!!document.querySelector('.assigned-qr img')?.complete`, returnByValue: true })
      if (ready.result.value) break
    }
    const position = await comando('Runtime.evaluate', { expression: `document.querySelector('.assigned-qr').getBoundingClientRect().left >= document.querySelector('.qr-fields').getBoundingClientRect().right`, returnByValue: true })
    assert.equal(position.result.value, true, 'El QR debe estar a la derecha del formulario')
    const desktop = await comando('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile('tmp/qr-assigned-desktop.png', Buffer.from(desktop.data, 'base64'))
    await comando('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: false })
    await comando('Runtime.evaluate', { expression: 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', awaitPromise: true })
    const mobileShot = await comando('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile('tmp/qr-assigned-mobile.png', Buffer.from(mobileShot.data, 'base64'))
    const mobile = await comando('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth <= innerWidth', returnByValue: true })
    assert.equal(mobile.result.value, true, 'El formulario no debe desbordar en celular')
    console.log('QR a la derecha verificado; formulario sin desborde en celular')
  }
  await comando('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
  await comando('Page.navigate', { url: origin + '/login' })
  let loginListo = false
  for (let i = 0; i < 80; i++) {
    await delay(150)
    const check = await comando('Runtime.evaluate', { expression: `!!document.querySelector('.auth-system-preview img')?.complete && document.querySelector('.auth-system-preview img').naturalWidth === 1280`, returnByValue: true })
    if (check.result.value) { loginListo = true; break }
  }
  assert.ok(loginListo, 'El login debe cargar la nueva captura de 1280 × 720')
  const login = await comando('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  await writeFile('tmp/login-updated.png', Buffer.from(login.data, 'base64'))
  console.log('Login con captura actualizada verificado')
} finally {
  ws?.close()
  navegador.kill()
  servidor.kill()
}
