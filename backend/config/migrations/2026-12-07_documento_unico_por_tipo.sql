-- El documento es único por tipo + número (un mismo número puede existir como CC y como TI).
-- Requerido por pacientesProvider (ON CONFLICT (tipo_documento, numero_documento)).
ALTER TABLE personas DROP CONSTRAINT IF EXISTS personas_numero_documento_key;
ALTER TABLE personas ADD CONSTRAINT personas_tipo_numero_documento_key UNIQUE (tipo_documento, numero_documento);

-- Permite auditar consultas de pacientes por documento (accion = 'SELECT').
ALTER TABLE audit_log DROP CONSTRAINT IF EXISTS audit_log_accion_check;
ALTER TABLE audit_log ADD CONSTRAINT audit_log_accion_check CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE', 'SELECT'));
