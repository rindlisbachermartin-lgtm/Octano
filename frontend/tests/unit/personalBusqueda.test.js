import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import Personal from '../../app/pages/personal.vue'

test('Personal filtra tras 300 ms sin nuevas peticiones y restaura la lista al borrar', async () => {
  globalThis.useAuthApi = () => ({ authorization: ref({ Authorization: 'prueba' }), user: ref({ id: 1 }) })
  globalThis.useWorkshopDay = () => ({ today: ref('2026-11-27') })
  globalThis.$fetch = jest.fn(async url => url === '/api/usuarios' ? [
    { id: 1, email: 'ana@example.test', rol: 'ADMIN', dueno: true, activo: true, mecanicoId: null },
    { id: 2, email: 'luis@example.test', rol: 'MECANICO', dueno: false, activo: true, mecanicoId: 7 },
  ] : [])
  const pagina = mount(Personal, { global: { stubs: { CommonFormatoInvalido: true, CommonModalDialog: true } } })
  await flushPromises()
  const filas = () => pagina.findAll('tbody tr')
  expect(filas()).toHaveLength(2)
  jest.useFakeTimers()
  const input = pagina.get('[aria-label="Buscar personal"]')
  await input.setValue('a')
  await jest.advanceTimersByTimeAsync(200)
  await input.setValue('ana')
  await jest.advanceTimersByTimeAsync(299)
  expect(filas()).toHaveLength(2)
  await jest.advanceTimersByTimeAsync(1)
  expect(filas()).toHaveLength(1)
  expect(filas()[0].text()).toContain('ana@example.test')
  await input.setValue('')
  expect(filas()).toHaveLength(2)
  expect($fetch).toHaveBeenCalledTimes(2)
})

test('Solo el dueño puede dar de baja al personal', async () => {
  globalThis.useWorkshopDay = () => ({ today: ref('2026-11-27') })
  globalThis.$fetch = jest.fn(async url => url === '/api/usuarios' ? [
    { id: 1, email: 'ana@example.test', rol: 'DUENO', dueno: true, activo: true, mecanicoId: null },
    { id: 2, email: 'luis@example.test', rol: 'MECANICO', dueno: false, activo: true, mecanicoId: 7 },
  ] : [])
  const montar = (rol) => {
    globalThis.useAuthApi = () => ({ authorization: ref({ Authorization: 'prueba' }), user: ref({ id: 1, rol }) })
    return mount(Personal, { global: { stubs: { CommonFormatoInvalido: true, CommonModalDialog: true } } })
  }
  const editarMecanico = async (pagina) => {
    await flushPromises()
    const fila = pagina.findAll('tbody tr').find(fila => fila.text().includes('luis@example.test'))
    await fila.find('button').trigger('click')
  }

  // Un administrador no dueño puede editar al mecánico, pero no darlo de baja.
  const admin = montar('ADMIN')
  await editarMecanico(admin)
  expect(admin.text()).not.toContain('Dar de baja')

  // El dueño sí puede.
  const dueno = montar('DUENO')
  await editarMecanico(dueno)
  expect(dueno.text()).toContain('Dar de baja')
})
