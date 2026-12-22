# Backend - Sistema de Gestión Médica

Sistema backend construido con **Supabase PostgreSQL** para datos y **Firebase Authentication** para autenticación.

## 🛠️ Stack Tecnológico

- **Node.js** + **Express.js** - Framework del servidor
- **Supabase** - Base de datos PostgreSQL managed
- **Firebase Authentication** - Autenticación y autorización con JWT
- **bcryptjs** - Hash de contraseñas
- **pg** - Cliente PostgreSQL para Node.js

## 📋 Requisitos Previos

- Node.js 16 o superior
- Cuenta en [Supabase](https://supabase.com/)
- Cuenta en [Firebase](https://firebase.google.com/)

## 🚀 Inicio Rápido

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar Supabase

Sigue las instrucciones en `SUPABASE_SETUP.txt`

### 3. Configurar Firebase

1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Crea un proyecto
3. Ve a Project Settings > Service Accounts
4. Genera una nueva clave privada
5. Guarda el archivo JSON como `config/serviceAccountKey.json`

### 4. Configurar variables de entorno

Copia `.env.example` a `.env` y completa con tus credenciales:

```bash
cp .env.example .env
```

Edita el archivo `.env`:

```env
# Supabase (desde Dashboard > Settings > Database)
DATABASE_URL=postgresql://postgres.[REF]:[PASS]@db.[REF].supabase.co:5432/postgres

# Firebase
FIREBASE_SERVICE_ACCOUNT_PATH=./config/serviceAccountKey.json

# Servidor
PORT=3000
NODE_ENV=development
```

### 5. Ejecutar schema SQL en Supabase

1. Ve a Supabase Dashboard > SQL Editor
2. Ejecuta el contenido de `config/schema.sql`
3. Ejecuta el contenido de `config/init_data.sql`

### 6. Iniciar servidor

```bash
# Desarrollo (con hot-reload)
npm run dev

# Producción
npm start
```

### 7. Verificar conexión

Visita: `http://localhost:3000/test-connection`

## 📁 Estructura del Proyecto

```
backend/
├── config/
│   ├── dataconnect.js       # Conexión a Supabase PostgreSQL
│   ├── firebase.js          # Firebase Admin SDK
│   ├── schema.sql           # DDL de la base de datos
│   └── init_data.sql        # Datos iniciales
│
├── controller/
│   ├── authController.js    # Registro, Login, Profile
│   ├── personasController.js
│   ├── medicosController.js
│   ├── rolesController.js
│   ├── credencialesController.js
│   └── adminController.js
│
├── routes/
│   ├── authRoutes.js
│   ├── personasRoutes.js
│   ├── medicosRoutes.js
│   ├── rolesRoutes.js
│   ├── credencialesRoutes.js
│   ├── citas.js
│   └── adminRoutes.js
│
├── utils/
│   └── authMiddleware.js    # Verificación de tokens y roles
│
├── server.js                # Servidor principal
├── package.json
└── .env.example
```

## 🔌 API Endpoints

### Autenticación (Públicos)

```
POST   /api/auth/register    Registrar nuevo usuario
POST   /api/auth/login       Iniciar sesión
```

### Usuarios (Requieren Auth)

```
GET    /api/auth/profile     Obtener perfil
POST   /api/auth/logout      Cerrar sesión
```

### Personas (Requieren Auth)

```
POST   /api/personas         Crear persona
GET    /api/personas         Listar personas
GET    /api/personas/:id     Obtener persona por ID
PUT    /api/personas/:id     Actualizar persona
DELETE /api/personas/:id     Eliminar persona (solo administrador)
GET    /api/personas/documento/:tipo/:numero  Buscar paciente por documento (ver sección Pacientes)
```

### Médicos (Requieren Auth)

```
POST   /api/medicos          Crear médico
GET    /api/medicos          Listar médicos
GET    /api/medicos/:id      Obtener médico
PUT    /api/medicos/:id      Actualizar médico
DELETE /api/medicos/:id      Eliminar médico
POST   /api/medicos/:id/especialidades       Asignar especialidad
DELETE /api/medicos/:id/especialidades/:id_esp  Remover especialidad
```

### Citas (Requieren Auth)

```
POST   /api/citas            Crear cita
GET    /api/citas            Listar citas (con filtros)
GET    /api/citas/:id        Obtener cita
PUT    /api/citas/:id        Actualizar cita
DELETE /api/citas/:id        Cancelar cita
```

### Especialidades (Requieren Auth)

```
POST   /api/especialidades   Crear especialidad (Admin/Empleado)
GET    /api/especialidades   Listar especialidades
GET    /api/especialidades/:id  Obtener especialidad con sus médicos
PUT    /api/especialidades/:id  Actualizar especialidad (Admin/Empleado)
DELETE /api/especialidades/:id  Eliminar especialidad (Admin/Empleado)
```

### Documentos (Requieren Auth)

```
POST   /api/documentos       Crear documento (Admin/Empleado)
GET    /api/documentos       Listar documentos (con filtros)
GET    /api/documentos/:id   Obtener documento
GET    /api/documentos/persona/:id  Obtener todos los docs de una persona
GET    /api/documentos/tipos Obtener tipos de documentos disponibles
PUT    /api/documentos/:id   Actualizar documento (Admin/Empleado)
DELETE /api/documentos/:id   Eliminar documento (Admin/Empleado)
```

### Roles (Solo Admin)

```
POST   /api/roles            Crear rol
GET    /api/roles            Listar roles
GET    /api/roles/:id        Obtener rol
PUT    /api/roles/:id        Actualizar rol
DELETE /api/roles/:id        Eliminar rol
```

### Administración (Solo Admin)

```
GET    /api/admin/users      Listar usuarios
DELETE /api/admin/users/:uid Eliminar usuario
PUT    /api/admin/users/:uid/role  Cambiar rol
```

## 🔐 Autenticación y Autorización

El sistema usa un enfoque híbrido:

1. **Firebase Auth** - Gestiona tokens JWT
2. **Supabase** - Almacena credenciales y datos

### Ejemplo de Request con Auth

```javascript
// Con Cookie (se establece automáticamente en login)
fetch('http://localhost:3000/api/personas', {
  credentials: 'include'
})

// Con Header
fetch('http://localhost:3000/api/personas', {
  headers: {
    'Authorization': 'Bearer <token>'
  }
})
```

## 🔌 Integración con Google Calendar

El sistema puede sincronizarse con Google Calendar para gestionar citas automáticamente.

### Configuración Rápida

1. **Obtén credenciales de Google Cloud**:
   - Ve a [Google Cloud Console](https://console.cloud.google.com/)
   - Crea una Service Account
   - Descarga las credenciales JSON

2. **Guarda las credenciales**:
   ```bash
   # Coloca el archivo en:
   backend/credentials/google-calendar-credentials.json
   ```

3. **Configura tu `.env`**:
   ```env
   GOOGLE_CALENDAR_CREDENTIALS_PATH=./credentials/google-calendar-credentials.json
   GOOGLE_CALENDAR_ID=tu_email@gmail.com
   TIMEZONE=America/Bogota
   ```

4. **Prueba la configuración**:
   ```bash
   node test-google-calendar.js
   ```

### Scripts Útiles

#### 1. **Test de Google Calendar**
Verifica que las credenciales funcionen correctamente:

```bash
node test-google-calendar.js
```

Resultado:
- ✅ Valida las credenciales
- ✅ Prueba la conexión con Google Calendar API
- ✅ Lista eventos del calendario
- ✅ Muestra errores específicos con soluciones

#### 2. **Convertir Credenciales a Variable de Entorno**
Convierte un archivo JSON de credenciales a formato de variable de entorno:

```bash
node convert-credentials-to-env.js ruta/al/archivo.json
```

Ejemplo:
```bash
node convert-credentials-to-env.js ./credentials/google-calendar-credentials.json
node convert-credentials-to-env.js C:/Downloads/mi-proyecto-123456.json
```

Resultado:
- ✅ Valida que el JSON sea correcto
- ✅ Convierte a formato de una línea
- ✅ Te da el texto listo para copiar en `.env`

### Solución de Problemas con Google Calendar

Si encuentras el error **"Invalid JWT Signature"**:

```bash
# Lee la guía completa de solución
cat SOLUCIONAR_ERROR_GOOGLE_CALENDAR.md

# O prueba las credenciales
node test-google-calendar.js
```

📖 **Guía detallada**: `SOLUCIONAR_ERROR_GOOGLE_CALENDAR.md`

---



---

## 🧑‍⚕️ Pacientes por documento y conexión con APIs externas

La historia clínica **no** se guarda en esta app: la empresa la gestiona en su propio sistema.
La app solo guarda una copia mínima del paciente (`personas`) para enlazar citas, documentos y gamificación.

Toda búsqueda de paciente por documento pasa por `services/pacientesProvider.js`
(`buscarPacientePorDocumento(tipo, numero)`), expuesta en:

```
GET /api/personas/documento/:tipo/:numero   (administrador o empleado)
```

Respuesta: `{ success, data, fuente: "local" | "externa", aviso? }`. Cada consulta queda en `audit_log` (`accion = 'SELECT'`).

### Modo por defecto (sin API)

```env
PACIENTES_PROVIDER=local
```

### Conectar una API REST de pacientes

```env
PACIENTES_PROVIDER=http
PACIENTES_API_URL=https://api.ejemplo.com/pacientes?tipo={tipo}&numero={numero}
PACIENTES_API_AUTH=bearer            # bearer | apikey | none
PACIENTES_API_TOKEN=xxxxx
PACIENTES_API_KEY_HEADER=x-api-key   # solo con apikey
PACIENTES_API_TIMEOUT_MS=5000
# campo nuestro -> ruta en la respuesta externa (soporta puntos para objetos anidados)
PACIENTES_API_MAP={"nombres":"data.firstName","apellidos":"data.lastName","fecha_nacimiento":"data.birthDate","telefono":"data.phone","correo":"data.email","direccion":"data.address"}
```

- Si la API responde 404 o sin nombres/apellidos, se busca en la copia local.
- Si la API falla o se demora, se responde con datos locales y un `aviso`.
- Si encuentra al paciente, se crea o actualiza la copia local (necesaria para `id_persona`).
- Para una API que no sea REST/JSON (SOAP, HL7, FHIR con otro formato), agrega una función junto a `buscarHttp` en el mismo archivo.

Check: `node test/pacientesProvider.check.js`

### Migraciones pendientes

Ejecutar en Supabase (SQL Editor), en orden:

1. `config/migrations/2026-12-07_quitar_historias_clinicas.sql` (respaldo previo en `Documentos/respaldo_historias_clinicas_2026-12-07.csv`, fuera de git)
2. `config/migrations/2026-12-07_documento_unico_por_tipo.sql` (requerido para `PACIENTES_PROVIDER=http` y para auditar consultas)

## 📚 Documentación Adicional

- `SUPABASE_SETUP.txt` - Configuración completa de Supabase
- `EJEMPLO_REGISTRO_LOGIN.txt` - Ejemplos de uso de la API
- `ARQUITECTURA_FINAL.txt` - Diagrama de arquitectura
- `RESUMEN_CAMBIOS.txt` - Historial de cambios
- `SOLUCIONAR_ERROR_GOOGLE_CALENDAR.md` - Guía de solución para Google Calendar

## 🧪 Testing

```bash
# Probar conexión
curl http://localhost:3000/test-connection

# Registrar usuario
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "tipo_documento": "CC",
    "numero_documento": "123456",
    "nombres": "Juan",
    "apellidos": "Pérez",
    "correo": "juan@email.com",
    "usuario": "juanperez",
    "contrasena": "Pass123!",
    "rol_nombre": "paciente"
  }'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "usuario": "juanperez",
    "contrasena": "Pass123!"
  }'
```

## 🔧 Solución de Problemas

### Error: "password authentication failed"
→ Verifica tus credenciales de Supabase en `.env`

### Error: "Firebase Admin no inicializado"
→ Verifica que `serviceAccountKey.json` exista en `config/`

### Error: "relation does not exist"
→ Ejecuta `schema.sql` en Supabase SQL Editor

### Error: "connect ETIMEDOUT"
→ Verifica tu conexión a internet y que DATABASE_URL sea correcta

## 📦 Deployment

### Variables de entorno en producción

Asegúrate de configurar estas variables en tu plataforma de hosting:

```env
DATABASE_URL=postgresql://...
FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}
PORT=3000
NODE_ENV=production
```

### Plataformas recomendadas

- **Vercel** - Para el backend
- **Railway** - Para backend con PostgreSQL
- **Render** - Para backend con PostgreSQL
- **Fly.io** - Para backend con PostgreSQL

## 🤝 Contribución

1. Fork el proyecto
2. Crea una rama (`git checkout -b feature/nueva-funcionalidad`)
3. Commit cambios (`git commit -am 'Agrega nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Crea un Pull Request

## 📄 Licencia

ISC

## 👥 Autores

Equipo de Hackathon Gamificación

## 🆘 Soporte

Si tienes problemas, revisa:
1. `SUPABASE_SETUP.txt` para configuración
2. `EJEMPLO_REGISTRO_LOGIN.txt` para ejemplos
3. Crea un issue en el repositorio
