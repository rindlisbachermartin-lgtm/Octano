/** @jest-environment node */
import { createBudgetPdf } from '../../app/utils/budgetPdf'

const data = {
  id: 1, date: '30/11/2026', client: { name: 'Cliente de prueba', phone: '1123456789', email: '', address: 'Calle 20' },
  vehicle: { brand: 'Toyota', model: 'Hilux', version: 'SRV', engine: '', plate: 'ABC123' },
  workshop: { nombre: 'Taller de prueba', calle: 'Roca', altura: 120, telefono: '1123456789' },
  description: 'Service', rows: [{ description: 'Aceite', quantity: 4, unitPrice: 100, total: 400 }],
  subtotal: 400, tax: 84, total: 484, vatPercent: 21,
}

function textPosition(pdf, text) {
  const match = [...pdf.output().matchAll(/([\d.-]+) ([\d.-]+) Td\n\(([^\n]*)\) Tj/g)].find(m => m[3].startsWith(text))
  expect(match).toBeDefined()
  return { x: Number(match[1]) / pdf.internal.scaleFactor,
    y: pdf.internal.pageSize.getHeight() - Number(match[2]) / pdf.internal.scaleFactor }
}

test('la dirección queda junto al nombre del taller y dentro de su recuadro', () => {
  const pdf = createBudgetPdf(data)
  const title = textPosition(pdf, 'TALLER DE PRUEBA')
  const address = textPosition(pdf, 'Roca 120')
  expect(address.x).toBeCloseTo(title.x)
  expect(address.y - title.y).toBeGreaterThan(5)
  expect(address.y - title.y).toBeLessThan(10)
  expect(pdf.getNumberOfPages()).toBe(1)
})

test.each([1, 80])('los totales tienen filas, columnas y bordes reales, también con %s renglones', count => {
  const pdf = createBudgetPdf({ ...data, rows: Array.from({ length: count }, (_, i) => ({ ...data.rows[0], description: `Material ${i + 1}` })) })
  const summary = pdf.lastAutoTable
  expect(summary.body).toHaveLength(3)
  expect(summary.body.map(row => row.cells[1].text.join(''))).toEqual(['Subtotal', 'IVA (21%)', 'TOTAL'])
  expect(summary.body.map(row => row.cells[2].text.join(''))).toEqual(['$ 400,00', '$ 84,00', '$ 484,00'])
  expect(summary.body[0].cells[0].rowSpan).toBe(3)
  const scale = pdf.internal.scaleFactor
  const pageHeight = pdf.internal.pageSize.getHeight()
  const lastPage = pdf.internal.pages[pdf.getNumberOfPages()].join('\n')
  const rectangles = [...lastPage.matchAll(/([\d.-]+) ([\d.-]+) ([\d.-]+) ([\d.-]+) re/g)]
    .map(m => ({ x: Number(m[1]) / scale, y: pageHeight - Number(m[2]) / scale,
      width: Number(m[3]) / scale, height: Math.abs(Number(m[4]) / scale) }))
  for (const row of summary.body) {
    for (const column of [1, 2]) {
      const cell = row.cells[column]
      expect(rectangles.some(rect => Math.abs(rect.x - cell.x) < 0.01 && Math.abs(rect.y - cell.y) < 0.01
        && Math.abs(rect.width - cell.width) < 0.01 && Math.abs(rect.height - cell.height) < 0.01)).toBe(true)
      expect(cell.y + cell.height).toBeLessThan(280)
    }
  }
  if (count > 14) expect(pdf.getNumberOfPages()).toBeGreaterThan(1)
})

test('un taller con nombre y dirección largos no se superpone con los datos del vehículo', () => {
  const pdf = createBudgetPdf({ ...data, workshop: { ...data.workshop,
    nombre: 'Taller mecánico integral de mantenimiento y reparación de vehículos de prueba',
    calle: 'Avenida del Camino del Taller de Prueba y Mantenimiento de Vehículos',
  } })
  const address = textPosition(pdf, 'Avenida del Camino')
  const vehicle = textPosition(pdf, 'TOYOTA')
  expect(vehicle.y - address.y).toBeGreaterThan(10)
})
