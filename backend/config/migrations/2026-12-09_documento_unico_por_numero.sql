-- El documento vuelve a ser único por NÚMERO, sin importar el tipo.
-- Decisión del equipo (2026-12-09): en Colombia un número de documento no se
-- repite entre tipos; la TI y la CC de una persona comparten número. Revierte la
-- parte de 2026-12-07_documento_unico_por_tipo.sql que permitía repetir el número
-- con otro tipo (la auditoría de consultas de esa migración se conserva).
--
-- Si la base tiene un mismo número con dos tipos, esta migración falla y no
-- cambia nada: hay que unificar esos registros antes de aplicarla.
-- Sin BEGIN/COMMIT: migrate.js la ejecuta en su propia transacción.
ALTER TABLE personas DROP CONSTRAINT IF EXISTS personas_tipo_numero_documento_key;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'personas_numero_documento_key') THEN
        ALTER TABLE personas ADD CONSTRAINT personas_numero_documento_key UNIQUE (numero_documento);
    END IF;
END $$;

-- El índice simple queda redundante con la restricción única.
DROP INDEX IF EXISTS idx_personas_numero_documento;
