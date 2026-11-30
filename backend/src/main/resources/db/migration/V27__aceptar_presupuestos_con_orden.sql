-- Regulariza estados históricos sin modificar sus importes ni su auditoría original.
UPDATE octano.presupuesto p
SET estado = 'ACEPTADO'
WHERE p.estado = 'PENDIENTE'
  AND EXISTS (
      SELECT 1 FROM octano.orden_trabajo o
      WHERE o.presupuesto_id = p.id AND o.taller_id = p.taller_id
        AND o.estado <> 'CANCELADO'
  );
