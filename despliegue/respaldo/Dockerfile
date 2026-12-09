# Copias de seguridad: pg_dump de la misma versión que el servidor, age para
# cifrar la copia externa y rclone para subirla (Oracle Object Storage u otro).
FROM postgres:17-alpine
RUN apk add --no-cache age rclone curl
COPY respaldo.sh restaurar.sh programar.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/respaldo.sh /usr/local/bin/restaurar.sh /usr/local/bin/programar.sh
ENTRYPOINT []
CMD ["programar.sh"]
