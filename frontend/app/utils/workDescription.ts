function detalleAutomatico(tipos: readonly string[]) {
  const detalles: string[] = []
  if (tipos.includes('SERVICE') || tipos.includes('Service de mantenimiento')) detalles.push('Service de mantenimiento')
  if (tipos.includes('DISTRIBUCION') || tipos.includes('Cambio de distribución')) detalles.push('Cambio de distribución')
  return detalles.join(' / ')
}

export function autocompletarDetalleTrabajo(actual: string, anteriores: readonly string[], seleccionados: readonly string[]) {
  // Solo reemplazar el texto vacío o el generado para la selección anterior.
  if (actual.trim() && actual !== detalleAutomatico(anteriores)) return actual
  return detalleAutomatico(seleccionados)
}
