ALTER TABLE octano.orden_trabajo
    ADD COLUMN componentes_distribucion VARCHAR(30)[] NOT NULL DEFAULT '{}',
    ADD CONSTRAINT componentes_distribucion_validos CHECK (
        componentes_distribucion <@ ARRAY['CORREA_DENTADA','TENSORES','RODAMIENTO','AGUA_DESTILADA','REFRIGERANTE','CORREA_POLI_V']::VARCHAR[]
        AND array_position(componentes_distribucion, NULL) IS NULL
        AND (cardinality(componentes_distribucion) = 0 OR 'DISTRIBUCION' = ANY(tipos_trabajo)));
