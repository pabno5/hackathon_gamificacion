-- Auditoría de consultas (accion = 'SELECT') y documento único por tipo + número.
-- La parte del documento la revierte 2026-12-09_documento_unico_por_numero.sql
-- (decisión del equipo: en Colombia el número no se repite entre tipos).
ALTER TABLE personas DROP CONSTRAINT IF EXISTS personas_numero_documento_key;
ALTER TABLE personas ADD CONSTRAINT personas_tipo_numero_documento_key UNIQUE (tipo_documento, numero_documento);

-- Permite auditar consultas de pacientes por documento (accion = 'SELECT').
ALTER TABLE audit_log DROP CONSTRAINT IF EXISTS audit_log_accion_check;
ALTER TABLE audit_log ADD CONSTRAINT audit_log_accion_check CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE', 'SELECT'));
