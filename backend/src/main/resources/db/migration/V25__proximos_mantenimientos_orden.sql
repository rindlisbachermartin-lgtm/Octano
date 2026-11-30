ALTER TABLE octano.orden_trabajo
    ADD COLUMN proximo_service_km INTEGER,
    ADD COLUMN proxima_distribucion_km INTEGER,
    ADD CONSTRAINT orden_proximo_service_valido CHECK (
        proximo_service_km IS NULL OR (kilometraje IS NOT NULL AND proximo_service_km > kilometraje
            AND proximo_service_km <= 9999999 AND 'SERVICE' = ANY(tipos_trabajo))),
    ADD CONSTRAINT orden_proxima_distribucion_valida CHECK (
        proxima_distribucion_km IS NULL OR (kilometraje IS NOT NULL AND proxima_distribucion_km > kilometraje
            AND proxima_distribucion_km <= 9999999 AND 'DISTRIBUCION' = ANY(tipos_trabajo)));
