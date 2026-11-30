import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import Modal from '../../app/components/inventario/ModalMovimientos.vue'

test('permite registrar un movimiento sin motivo y muestra el guion confirmado por la API', async () => {
  globalThis.useAuthApi = () => ({ authorization: ref({ Authorization: 'Bearer prueba' }) })
  const movimiento = { id: 1, tipo: 'ENTRADA', cantidad: 2, stockPosterior: 2, motivo: '-', fecha: '2026-11-30T12:00:00Z' }
  globalThis.$fetch = jest.fn()
    .mockResolvedValueOnce({ contenido: [], totalPaginas: 0 })
    .mockResolvedValueOnce(movimiento)
    .mockResolvedValueOnce({ contenido: [movimiento], totalPaginas: 1 })
  const modal = mount(Modal, { props: { part: { id: 7, name: 'Filtro', stock: 0 }, editable: true } })
  await flushPromises()
  await modal.get('input[type=number]').setValue(2)
  await modal.get('form').trigger('submit')
  await flushPromises()
  expect($fetch).toHaveBeenNthCalledWith(2, '/api/repuestos/7/movimientos', expect.objectContaining({ method: 'POST', body: { tipo: 'ENTRADA', cantidad: 2, motivo: '' } }))
  expect(modal.emitted('updated')).toHaveLength(1)
  expect(modal.get('tbody tr').text()).toContain('-')
})
