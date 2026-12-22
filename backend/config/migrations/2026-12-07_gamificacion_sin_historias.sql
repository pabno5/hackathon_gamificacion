-- Gamificación sin historia clínica: las misiones que vivían en la pantalla
-- de historias ya no se pueden completar. Se desactivan (los nuevos empleados
-- no las reciben) y se borra su progreso para que el % de cada empleado se
-- calcule solo con las misiones vigentes (v_gamificacion_resumen cuenta filas).
BEGIN;
UPDATE gamificacion_features
   SET activa = FALSE
 WHERE codigo IN ('R-08', 'M-03', 'M-04', 'M-05', 'M-06', 'M-07');

DELETE FROM gamificacion_progreso
 WHERE id_feature IN (SELECT id_feature FROM gamificacion_features WHERE activa = FALSE);
COMMIT;
