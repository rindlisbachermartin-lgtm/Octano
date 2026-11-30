import { jsPDF } from 'jspdf'
import { autoTable, type UserOptions } from 'jspdf-autotable'
import { vehicleVersion } from './vehicleDisplay'

interface BudgetPdfData {
  id: number
  date: string
  client: { name: string; phone: string; email: string; address?: string } | null
  vehicle: { brand: string; model: string; version?: string; engine: string; plate: string; vin?: string } | null
  description: string
  rows: { description: string; quantity: string | number; unitPrice: number; total: number }[]
  subtotal: number
  tax: number
  total: number
  workshop?: { nombre: string; calle: string; altura: number | null; telefono: string }
  workshopNombre?: string
  vatPercent?: number
}

export function createBudgetPdf(data: BudgetPdfData) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const money = (value: number) => `$ ${Number(value || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}`
  const margin = 12
  const width = 186
  let endY = 0
  const table = (options: UserOptions) => {
    autoTable(doc, {
      theme: 'grid', margin: { top: 14, bottom: 18, left: margin, right: margin },
      styles: { font: 'helvetica', fontSize: 8, textColor: 0, fillColor: 255,
        lineColor: 0, lineWidth: 0.2, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: 245, textColor: 0, fontStyle: 'bold' },
      rowPageBreak: 'avoid',
      ...options,
      didDrawPage: (hook) => { endY = hook.cursor?.y ?? endY },
    })
    return endY
  }

  doc.setProperties({ title: `Presupuesto #${data.id}`, author: data.workshop?.nombre ?? '' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('PRESUPUESTO - ESTIMACIÓN REPARACIÓN', 105, 19, { align: 'center' })
  table({ startY: 25, body: [[`N° Presupuesto: ${data.id}`, `Fecha: ${data.date}`]],
    styles: { fontSize: 9, fontStyle: 'bold', cellPadding: 2.5, lineColor: 0, lineWidth: 0.2 },
    columnStyles: { 0: { cellWidth: width / 2 }, 1: { cellWidth: width / 2 } },
  })

  const headerY = endY + 4
  const clientBottom = table({ startY: headerY, margin: { left: 106, right: margin }, tableWidth: 92,
    body: [
      ['Cliente:', data.client?.name.toUpperCase() || ''],
      ['Teléfono:', data.client?.phone || ''],
      ['Dirección:', data.client?.address || ''],
      ['Mail:', data.client?.email || ''],
    ], columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 68 } },
  })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  const workshopTitle: string[] = doc.splitTextToSize((data.workshopNombre || data.workshop?.nombre || '').toUpperCase(), 82)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const workshopLines = data.workshop
    ? [[data.workshop.calle, data.workshop.altura].filter(value => value != null && value !== '').join(' '), `Tel: ${data.workshop.telefono}`]
    : []
  const workshopDetails: string[] = workshopLines.flatMap(line => doc.splitTextToSize(line, 82))
  const titleHeight = workshopTitle.length * 13 / doc.internal.scaleFactor * 1.15
  const detailsHeight = workshopDetails.length * 8 / doc.internal.scaleFactor * 1.4
  const blockHeight = titleHeight + (workshopDetails.length ? 2 + detailsHeight : 0)
  const headerBottom = Math.max(clientBottom, headerY + blockHeight + 8)
  const textTop = headerY + (headerBottom - headerY - blockHeight) / 2
  doc.rect(margin, headerY, 90, headerBottom - headerY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(workshopTitle, margin + 4, textTop, { baseline: 'top', lineHeightFactor: 1.15 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  if (workshopDetails.length) doc.text(workshopDetails, margin + 4, textTop + titleHeight + 2, { baseline: 'top', lineHeightFactor: 1.4 })

  table({ startY: headerBottom + 4, body: [
    ['MARCA:', data.vehicle?.brand.toUpperCase() || ''],
    ['MODELO:', `${data.vehicle?.model || ''} ${data.vehicle?.engine || ''}`.trim().toUpperCase()],
    ['VERSION:', vehicleVersion(data.vehicle?.version)],
    ['MATRICULA:', data.vehicle?.plate || ''],
    ['ASUNTO:', data.description.toUpperCase()],
  ], columnStyles: { 0: { cellWidth: 30, fontStyle: 'bold' }, 1: { cellWidth: 156 } } })

  const rows = data.rows.map(row => [row.description, String(row.quantity), money(row.unitPrice), money(row.total)])
  while (rows.length < 14) rows.push(['', '', '', ''])
  table({ startY: endY + 4,
    head: [['REFERENCIA / DETALLE PIEZAS', 'CANTIDAD', 'VALOR UNITARIO', 'TOTAL']],
    body: rows,
    columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 33, halign: 'right' }, 3: { cellWidth: 33, halign: 'right' } },
  })
  table({ startY: endY, pageBreak: 'avoid', body: [
    [{ content: 'Presupuesto o estimación, bajo reserva del desmontaje.\nLos valores son expresados en pesos argentinos.\nValidez del presupuesto: 15 días.', rowSpan: 3 }, 'Subtotal', money(data.subtotal)],
    [`IVA (${data.vatPercent ?? 21}%)`, money(data.tax)],
    ['TOTAL', money(data.total)],
  ], columnStyles: {
    0: { cellWidth: width * 0.62, fontSize: 8, valign: 'middle' },
    1: { cellWidth: width * 0.38 * 0.4, fontStyle: 'bold', fontSize: 9, halign: 'center', valign: 'middle', minCellHeight: 9 },
    2: { cellWidth: width * 0.38 * 0.6, fontStyle: 'bold', fontSize: 11, halign: 'right', valign: 'middle' },
  } })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100)
    doc.text(`Presupuesto #${data.id} | Página ${page} de ${pages}`, 105, 288, { align: 'center' })
  }
  return doc
}
