/** @jest-environment node */
import { apiRequest, navigationRef } from '../../app/utils/navigationCache'

test('el servidor no comparte respuestas ni estado entre peticiones SSR', async () => {
  globalThis.$fetch = jest.fn().mockResolvedValue({ contenido: [] })
  const headers = { Authorization: 'Bearer fixture-SSR' }
  await apiRequest('/api/clientes', { headers })
  await apiRequest('/api/clientes', { headers })
  expect($fetch).toHaveBeenCalledTimes(2)
  navigationRef('clientes', () => []).value.push('privado')
  expect(navigationRef('clientes', () => []).value).toEqual([])
})
