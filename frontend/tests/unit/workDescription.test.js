import { autocompletarDetalleTrabajo } from '../../app/utils/workDescription'

test.each([
  [['SERVICE'], 'Service de mantenimiento'],
  [['DISTRIBUCION'], 'Cambio de distribución'],
  [['Cambio de distribución', 'Service de mantenimiento'], 'Service de mantenimiento / Cambio de distribución'],
  [['OTRO'], ''],
])('completa el detalle vacío para %s', (tipos, esperado) => {
  expect(autocompletarDetalleTrabajo('', [], tipos)).toBe(esperado)
})

test('al quitar tipos actualiza únicamente el texto generado', () => {
  expect(autocompletarDetalleTrabajo('Service de mantenimiento / Cambio de distribución', ['SERVICE', 'DISTRIBUCION'], ['SERVICE'])).toBe('Service de mantenimiento')
  expect(autocompletarDetalleTrabajo('Service de mantenimiento', ['SERVICE'], [])).toBe('')
  expect(autocompletarDetalleTrabajo('Service de mantenimiento con aceite 5W30', ['SERVICE'], [])).toBe('Service de mantenimiento con aceite 5W30')
})
