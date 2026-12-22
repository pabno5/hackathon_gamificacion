-- Datos administrativos del paciente que pide el formulario de registro:
-- EPS / aseguradora y nombre del contacto de emergencia (no son datos clínicos).
ALTER TABLE personas ADD COLUMN IF NOT EXISTS eps VARCHAR(100);
ALTER TABLE personas ADD COLUMN IF NOT EXISTS contacto_emergencia VARCHAR(150);
