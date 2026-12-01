-- El rol RECEPCION deja de existir. Las cuentas existentes se desactivan y
-- pasan a ADMIN para conservar el historial de auditoría que las referencia
-- (usuario_modificacion_id, creado_por, etc.).
UPDATE octano.usuario
SET activo = FALSE,
    token_version = token_version + 1,
    tipo_usuario_id = 1
WHERE tipo_usuario_id = 2;

DELETE FROM octano.tipo_usuario WHERE id = 2;
