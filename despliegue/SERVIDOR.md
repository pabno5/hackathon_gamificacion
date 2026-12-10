# Puesta en marcha en Oracle Cloud

Guía paso a paso de la fase 3 de `DocumentosProyecto/PLAN_DESPLIEGUE_VPS.md`
(tareas 3.1 a 3.6). Lo que pasa dentro de la pila (servicios, copias,
restauración, consola de Keycloak) está en [README.md](README.md).

Durante esta fase solo se cargan **datos sintéticos** (Ley 1581 de 2012).

| Paso | Dónde | Tarea del plan |
|---|---|---|
| 1. Llave SSH | Equipo del equipo | 3.1 |
| 2. Crear la instancia | Consola de Oracle | 3.1 |
| 3. Abrir 80 y 443 en la red | Consola de Oracle | 3.2 |
| 4. Preparar el servidor | VPS | 3.2 |
| 5. Subdominio | DuckDNS y VPS | 3.3 |
| 6. Variables y llaves | VPS | 3.4 |
| 7. Levantar la pila | VPS | 3.4 |
| 8. Esquema, administrador y sedes | VPS y portal | 3.5 |
| 9. Copia externa y prueba de restauración | Oracle, equipo y VPS | 3.5b |
| 10. Monitoreo | UptimeRobot y Healthchecks.io | 3.6 |

## 1. Llave SSH

En el computador desde el que se administrará el VPS (PowerShell):

```powershell
ssh-keygen -t ed25519 -f $HOME\.ssh\cardenas-oracle -C cardenas-vps
```

Ponga una frase de paso. Se crean `cardenas-oracle` (privada: no sale de ese
equipo; guarde una copia en el gestor del equipo) y `cardenas-oracle.pub`
(pública: se pega en Oracle).

## 2. Crear la instancia

En la consola de Oracle: **Compute → Instances → Create instance**.

| Campo | Valor |
|---|---|
| Name | `cardenas-vps` |
| Image | **Canonical Ubuntu 24.04** (no la versión Minimal) |
| Shape | **Ampere → VM.Standard.A1.Flex**, 2 OCPU y 12 GB de memoria |
| Networking | Crear una red (VCN) y una subred pública nuevas; **asignar dirección IPv4 pública** |
| Add SSH keys | Pegar el contenido de `cardenas-oracle.pub` |
| Boot volume | 100 GB (el uso gratuito llega a 200 GB en total) |

Anote la **IP pública** que aparece al terminar.

Si Oracle responde *Out of capacity for shape VM.Standard.A1.Flex*, en esa
región no quedan máquinas Ampere gratuitas en ese momento. Las regiones con un
solo *availability domain* (por ejemplo Bogotá, que solo tiene `AD-1`) no
permiten probar con otro, y la región de origen de una cuenta gratuita no se
puede cambiar. Qué hacer, en este orden:

1. **Pasar la cuenta a *Pay As You Go*** (**Billing → Upgrade and Manage
   Payment**). Es lo que más funciona: la misma máquina sigue dentro del uso
   gratuito y no genera cobro, pero la cuenta deja de competir por la capacidad
   reservada a cuentas gratuitas. También evita que Oracle recupere instancias
   con poco uso de procesador (ver plan §5.1). Para verificar la tarjeta,
   Oracle hace una **retención temporal** de unos 100 USD (en Colombia se vio
   como un cobro de unos 320.000 COP). No es un pago: el banco la libera en
   unos días. Si la tarjeta no tiene ese cupo, la retención se rechaza y la
   cuenta sigue gratuita; use una tarjeta de crédito con cupo suficiente o siga
   con las opciones 2 y 3. La activación puede tardar desde minutos hasta un día. Luego
   configure una alerta de presupuesto en **Billing → Budgets** (por ejemplo
   1 USD) para enterarse si algo empieza a cobrar.
2. **Reintentar** más tarde o en otra franja (madrugada o fin de semana). El
   formulario conserva los datos: basta con presionar **Create** de nuevo.
3. **Pedir 1 OCPU y 6 GB** en lugar de 2 y 12. Es más fácil de conseguir y la
   pila cabe (en reposo usa cerca de 1,2 GB, con 2 GB de *swap*); después se
   puede ampliar desde **Edit → Shape**, sujeto también a capacidad.

En **Advanced options** deje *Capacity type* en **On-demand capacity** (la
*Preemptible* puede ser apagada por Oracle en cualquier momento) y no elija un
*fault domain*.

## 3. Abrir 80 y 443 en la red

Oracle filtra el tráfico en dos lugares: la red (lista de seguridad) y el
sistema del VPS (lo abre el script del paso 4).

**Networking → Virtual cloud networks →** la red creada **→** la subred pública
**→ Security → Default Security List → Add Ingress Rules.** Agregue tres
reglas, todas con *Source CIDR* `0.0.0.0/0`:

| IP Protocol | Destination port |
|---|---|
| TCP | 80 |
| TCP | 443 |
| UDP | 443 |

La regla del puerto 22 (SSH) ya viene. No abra ningún otro puerto: la base de
datos y la consola de Keycloak solo escuchan dentro del VPS.

## 4. Preparar el servidor

```powershell
ssh -i $HOME\.ssh\cardenas-oracle ubuntu@<IP>
```

En el VPS:

```sh
git clone -b Union https://github.com/pabno5/hackathon_gamificacion.git
sudo bash hackathon_gamificacion/despliegue/servidor/preparar-servidor.sh
```

El script (se puede repetir sin daño):

- actualiza el sistema y activa las actualizaciones automáticas de seguridad,
  con reinicio a las 3:30 a. m. (Colombia) cuando hace falta;
- deja SSH solo con llave, sin contraseñas y sin entrar como root;
- abre 80 y 443 en el cortafuegos del sistema;
- activa fail2ban: 5 intentos fallidos de SSH bloquean la IP una hora;
- pone la zona horaria en UTC y 2 GB de swap;
- instala Docker y Docker Compose con rotación de logs.

**Antes de cerrar la sesión**, abra otra terminal y compruebe que puede entrar
por SSH. Después salga y vuelva a entrar (para usar `docker` sin `sudo`).

En una imagen recién creada, la actualización suele dejar un reinicio
pendiente (por ejemplo por `libc6`). Si existe `/var/run/reboot-required`,
reinicie de una vez con `sudo systemctl reboot` y, al volver, compruebe que el
cortafuegos y el swap siguen activos:

```sh
sudo iptables -S INPUT | grep -E 'dport (80|443)'   # tres reglas
swapon --show                                        # /swapfile 2G
systemctl is-active docker fail2ban                  # active, active
```

La primera vez, el script tardó unos 4 minutos en una máquina de 1 OCPU.

## 5. Subdominio

1. Entre a [duckdns.org](https://www.duckdns.org) con la cuenta de Google del
   proyecto, cree el subdominio (por ejemplo `cardenas`) y ponga la IP pública
   en *current ip*.
2. En el VPS, guarde el token para que el subdominio siga a la IP si cambia:

   ```sh
   cd ~/hackathon_gamificacion/despliegue
   mkdir -p -m 700 credentials
   echo "DUCKDNS_SUBDOMINIO=cardenas" > credentials/duckdns.env   # sin .duckdns.org
   bash servidor/poner-secreto.sh credentials/duckdns.env DUCKDNS_TOKEN
   ```

   `poner-secreto.sh` pide el token sin mostrarlo (se puede pegar), lo guarda
   con permisos 600 y no lo deja en el historial de la terminal. Luego:

   ```sh
   bash servidor/actualizar-duckdns.sh        # debe decir "DuckDNS actualizado"
   crontab -e                                  # y agregar la línea:
   */5 * * * * /home/ubuntu/hackathon_gamificacion/despliegue/servidor/actualizar-duckdns.sh >/dev/null 2>&1
   ```

3. Compruebe desde su equipo: `nslookup cardenas.duckdns.org` debe devolver la IP.

## 6. Variables y llaves

```sh
cd ~/hackathon_gamificacion/despliegue
bash servidor/generar-env.sh cardenas.duckdns.org
```

El script genera todas las contraseñas y secretos y lista lo que falta. Los
valores que no son secretos se pueden poner con `nano .env`; los secretos, con
`poner-secreto.sh`, que no los muestra en pantalla:

```sh
bash servidor/poner-secreto.sh .env CHATBOT_INTERNAL_SECRET   # el mismo valor que en Railway
bash servidor/poner-secreto.sh .env SMTP_PASSWORD   # la contraseña de aplicación, sin espacios
```

Lo que falta completar:

| Variable | De dónde sale |
|---|---|
| `SMTP_FROM`, `SMTP_USER` | Correo de la cuenta de Google del proyecto |
| `SMTP_PASSWORD` | Contraseña de aplicación de esa cuenta |
| `AVISOS_CORREO`, `CLINICA_TELEFONO` | `true` para avisar por correo al paciente cuando su cita se agenda, cambia o se cancela (con el mismo SMTP); el teléfono de la clínica aparece en el correo (opcional) |
| `CHATBOT_URL` | Dirección pública del chatbot en Railway, sin barra final (ya viene en `.env.example`) |
| `CHATBOT_INTERNAL_SECRET` | Secreto compartido con el chatbot: **debe ser idéntico** a la variable del mismo nombre en Railway. `generar-env.sh` crea uno; cópielo a Railway o reemplácelo por el de Railway con `poner-secreto.sh` |
| `RCLONE_DESTINO`, `RESPALDO_CLAVE_PUBLICA` | Paso 9 (se pueden dejar vacías por ahora) |
| `RESPALDO_AVISO_URL` | Paso 10 (puede quedar vacía por ahora) |

Guarde una copia del `.env` completo en el gestor de contraseñas del equipo:
sin él no se pueden restaurar las copias en otro servidor.

**Google Calendar (cuando la llave exista).** Se usa una cuenta de servicio de
la cuenta de Google del proyecto:

1. En [console.cloud.google.com](https://console.cloud.google.com): proyecto
   nuevo (`cardenas-portal`), **APIs y servicios → Biblioteca → Google Calendar
   API → Habilitar**, y **IAM y administración → Cuentas de servicio → Crear**
   (`cardenas-calendar`, sin roles). En **Claves → Agregar clave → JSON** se
   descarga la llave.
2. En [calendar.google.com](https://calendar.google.com), con la misma cuenta:
   un calendario por sede, compartido con el correo de la cuenta de servicio con
   permiso **Hacer cambios en los eventos**. Su ID está en **Integrar el
   calendario** y se pone en **Administración → Sedes**.
3. Desde su equipo, copie la llave al VPS con el nombre que espera la API:

   ```powershell
   scp -i $HOME\.ssh\cardenas-oracle <archivo>.json ubuntu@<IP>:~/hackathon_gamificacion/despliegue/credentials/google-calendar-credentials.json
   ```

4. En el VPS, dé permiso de lectura al contenedor de la API. La API corre como
   el usuario `node` (uid 1000) y en la imagen de Oracle el usuario `ubuntu` es
   el 1001, así que con permisos 600 la API no puede leer la llave:

   ```sh
   cd ~/hackathon_gamificacion/despliegue
   chmod 711 credentials
   sudo chown 1000:ubuntu credentials/google-calendar-credentials.json
   sudo chmod 640 credentials/google-calendar-credentials.json
   ```

5. En el `.env`, `GOOGLE_CALENDAR_AUTO_SYNC=true`, y `docker compose up -d api`.
   En `docker compose logs api` debe aparecer `[Calendar] cliente inicializado`.

Sin la llave, la aplicación funciona y la sincronización queda apagada.

## 7. Levantar la pila

```sh
docker compose up -d --build
```

El chatbot no corre en el VPS sino en Railway (ver «Chatbot en Railway» al final).
Para correr la construcción sin depender de la sesión SSH:
`nohup docker compose up -d --build > ~/compose-up.log 2>&1 &` y revisar
`docker compose ps`.

```sh
docker compose ps
```

`postgres`, `keycloak`, `api` y `respaldo` deben quedar *healthy* y
`caddy` *running*. Abra `https://cardenas.duckdns.org`: Caddy obtiene el
certificado en el primer acceso (puede tardar unos segundos). Si falla, revise
`docker compose logs caddy`: casi siempre es el paso 3 o el 5.

## 8. Esquema, administrador y sedes

```sh
docker compose run --rm --no-deps api node scripts/migrate.js
 docker compose run --rm --no-deps api node scripts/create-admin.js <correo> '<contraseña>' <nombres> <apellidos> <documento>
```

El espacio al inicio del segundo comando evita que quede en el historial. La
contraseña del administrador debe tener al menos 8 caracteres y ser distinta del correo.

En el portal, con el administrador:

1. **Administración → Sedes:** revisar las sedes y poner el ID del calendario de
   Google de cada una (el calendario debe estar compartido con la cuenta de servicio).
2. **Administración → Empleados:** crear empleados de prueba (datos sintéticos).
3. Probar la recuperación de contraseña: debe llegar el correo con un enlace a
   `https://cardenas.duckdns.org/auth/...`.
4. Probar los avisos al paciente: agendar una cita para un paciente de prueba
   con un correo del equipo (por ejemplo `cuenta+paciente@gmail.com`), cambiarle
   la hora y cancelarla. Deben llegar tres correos, y en `docker compose logs api`
   aparecer `[Avisos] correo de cita ... enviado`.

## 9. Copia externa y prueba de restauración

**Clave de cifrado** (en un equipo del equipo, no en el VPS):

```powershell
winget install FiloSottile.age
age-keygen -o cardenas-respaldo.key
```

Guarde `cardenas-respaldo.key` en el gestor del equipo. La línea `age1...` que
imprime es la llave pública: va en `RESPALDO_CLAVE_PUBLICA`.

**Destino en Oracle Object Storage** (gratis hasta 20 GB):

1. **Storage → Buckets → Create bucket:** `cardenas-respaldos`, privado.
2. Anote el *namespace* (aparece en el detalle del bucket) y la región (por ejemplo `sa-bogota-1`).
3. **Perfil (arriba a la derecha) → Customer secret keys → Generate secret key.**
   Copie la llave secreta en ese momento (no se vuelve a mostrar) y el *Access key*.
4. En el VPS, `nano credentials/rclone.conf`:

   ```
   [oracle]
   type = s3
   provider = Other
   access_key_id = <Access key>
   secret_access_key = <llave secreta>
   endpoint = https://<namespace>.compat.objectstorage.<región>.oraclecloud.com
   region = <región>
   no_check_bucket = true
   ```

   ```sh
   chmod 600 credentials/rclone.conf
   ```

5. En el `.env`: `RCLONE_DESTINO=oracle:cardenas-respaldos` y `RESPALDO_CLAVE_PUBLICA=age1...`.
6. Probar:

   ```sh
   docker compose up -d respaldo
   docker compose run --rm respaldo respaldo.sh             # debe terminar con "copia externa subida"
   docker compose run --rm respaldo rclone ls oracle:cardenas-respaldos
   ```

**Prueba de restauración (3.5b).** Se hace ahora, mientras solo hay datos de
prueba, para saber que la copia externa sirve:

1. Descargue la última copia (`cardenas_<fecha>.tar.age`) desde el bucket en la
   consola de Oracle y descífrela en su equipo:

   ```powershell
   age -d -i cardenas-respaldo.key -o copia.tar cardenas_<fecha>.tar.age
   scp -i $HOME\.ssh\cardenas-oracle copia.tar ubuntu@<IP>:~/
   ```

2. En el VPS, haga un cambio visible (por ejemplo, cree un paciente de prueba) y restaure:

   ```sh
   cd ~/hackathon_gamificacion/despliegue
   tar -xf ~/copia.tar -C respaldos/ && rm ~/copia.tar
   docker compose stop api keycloak
   docker compose run --rm respaldo restaurar.sh <fecha> --si
   docker compose up -d
   ```

3. Compruebe que el paciente creado después de la copia ya no está, que los
   empleados entran y que el chatbot responde. Borre `copia.tar` de su equipo.

## 10. Monitoreo

**Disponibilidad:** en [UptimeRobot](https://uptimerobot.com) (plan gratuito),
con el correo del equipo, cree tres monitores *HTTP(s)* cada 5 minutos:

| Monitor | URL | Comprueba |
|---|---|---|
| Portal | `https://cardenas.duckdns.org/` | Caddy y el frontend |
| API y base | `https://cardenas.duckdns.org/api/v1/salud` (tipo *Keyword*, palabra `ok`) | API y PostgreSQL |
| Inicio de sesión | `https://cardenas.duckdns.org/auth/realms/Cardenas/.well-known/openid-configuration` | Keycloak |

**Copias de seguridad:** en [Healthchecks.io](https://healthchecks.io) (plan
gratuito), cree un chequeo con período de 1 día y gracia de 2 horas. Ponga su
URL (`https://hc-ping.com/...`) en `RESPALDO_AVISO_URL` y:

```sh
docker compose up -d respaldo
docker compose run --rm respaldo respaldo.sh
```

El chequeo debe pasar a verde. Si una copia falla o un día no se hace,
Healthchecks.io manda el correo.

## Después

- Recorrido de pruebas por rol, desde celular y computador (tarea 3.7).
- Comprobar las cabeceras de seguridad: `curl -sI https://cardenas.duckdns.org`.
- Actualizar la aplicación: ver "Actualizar" en [README.md](README.md).

## Chatbot en Railway

Por costo y memoria del VPS, el chatbot corre como servicio aparte en Railway
(`https://chatbot-production-8d0df295.up.railway.app`). El sitio público lo
consulta directamente (`POST /buscar`) y la API lo llama para subir y borrar
PDF (`/admin/documentos`, con la cabecera `X-Internal-Secret`).

Variables del servicio en Railway:

| Variable | Valor |
|---|---|
| `LLM_PROVIDER` | `ollama` (o `groq` con `GROQ_API_KEY`) |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Dirección interna del servicio de Ollama en Railway y modelo descargado |
| `CHATBOT_INTERNAL_SECRET` | El mismo valor que en el `.env` del VPS |
| `CHATBOT_CORS_ORIGINS` | `https://cardenasvision.duckdns.org` |
| `CHATBOT_TRUST_PROXY` | `true` (el límite de consultas cuenta por visitante, no por el proxy de Railway) |
| `CHATBOT_DOCS_FOLDER`, `CHATBOT_DB_PATH` | Rutas dentro de un volumen de Railway, para que los PDF subidos no se pierdan al redesplegar |

Si cambia la dirección de Railway: actualizar `CHATBOT_URL` en `.env` y
`docker compose up -d --build caddy api` (el frontend la lleva compilada).

Las copias de seguridad del VPS ya no incluyen los PDF del chatbot: quedan en
el volumen de Railway. Guarde aparte los PDF que se suban desde el portal.
Las copias hechas antes de este cambio traen `chatbot.tar.gz`, que la
restauración ignora.
