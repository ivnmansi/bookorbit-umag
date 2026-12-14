# Fork UMAG: lista de implementación

Lista de trabajo del fork de BookOrbit para el **repositorio digital de la Biblioteca Central UMAG**
(Propuesta 1 del informe, cap. 6). Cada tarea se vincula con un requerimiento del informe (RF/RNF).
La Propuesta 2 (tótem de ingreso) no usa BookOrbit y queda fuera de este fork.

> Regla del fork (RNF6): cambios chicos, aislados y documentados aquí, para poder seguir haciendo
> `git merge upstream/main` sin conflictos grandes.

## Índice

- [Estado general](#estado-general)
- [Decisiones pendientes](#decisiones-pendientes)
- [1. Desarrollo](#1-desarrollo)
  - [1.1 Estadísticas de uso exportables](#11-estadísticas-de-uso-exportables-rf6-rf7)
  - [1.2 Ocultar funciones no pertinentes](#12-ocultar-funciones-no-pertinentes)
  - [1.3 Bloquear la descarga de archivos](#13-bloquear-la-descarga-de-archivos-rf4)
  - [1.4 Identidad institucional](#14-identidad-institucional-rnf1)
  - [1.5 Traducción al español](#15-traducción-al-español-rnf1)
- [2. Configuración](#2-configuración)
  - [2.1 Inicio de sesión con Keycloak](#21-inicio-de-sesión-con-keycloak-rnf2-rf5)
- [3. Infraestructura y despliegue](#3-infraestructura-y-despliegue)
- [4. Mantenimiento del fork](#4-mantenimiento-del-fork-rnf6)

---

## Estado general

En el orden sugerido de trabajo:

| #   | Tarea                                                                       | Prioridad | Estado                                      | Siguiente paso                                       |
| --- | --------------------------------------------------------------------------- | --------- | ------------------------------------------- | ---------------------------------------------------- |
| 1   | [1.1 Estadísticas exportables](#11-estadísticas-de-uso-exportables-rf6-rf7) | Alta      | Casi lista: endpoint, CSV, pantalla y tests | Decidir qué cuenta como "consulta" (lecturas cortas) |
| 2   | [1.3 Bloqueo de descargas](#13-bloquear-la-descarga-de-archivos-rf4)        | Alta      | Lista (con límite documentado)              | Probar a mano con un usuario lector                  |
| 3   | [1.2 Ocultar funciones](#12-ocultar-funciones-no-pertinentes)               | Media     | Evaluada, sin implementar                   | Perfil "Lector" y flag `VITE_UMAG_MODE`              |
| 4   | [1.5 Español](#15-traducción-al-español-rnf1)                               | Media     | Idioma por defecto listo                    | Completar las claves que faltan                      |
| 5   | [1.4 Identidad](#14-identidad-institucional-rnf1)                           | Baja      | Sin empezar                                 | Nombre, logo y enlace al código fuente               |
| 6   | [2. Configuración](#2-configuración)                                        | :         | Sin empezar                                 | Bibliotecas, colecciones y permisos en el piloto     |
| 7   | [3. Infraestructura](#3-infraestructura-y-despliegue)                       | :         | Sin empezar                                 | Coordinar NAS y red con la DSI                       |

## Decisiones pendientes

Afectan el diseño; conviene resolverlas antes de seguir desarrollando.

- **Inicio de sesión con el Keycloak de la Universidad** (en conversación con la DSI): es el inicio de sesión
  único de todas las páginas de la UMAG. Keycloak es un proveedor OIDC, así que BookOrbit lo soporta sin
  código nuevo (ver [2.1](#21-inicio-de-sesión-con-keycloak-rnf2-rf5)). Falta confirmar con la DSI que
  registren el cliente y qué grupos o roles pueden enviar (define RF5 y el desglose por carrera).
- ¿Acreditación necesita el uso por **carrera del lector** o por **colección del libro**? Cambia la consulta de 1.1.
- ¿Cuenta como "consulta" cada apertura o solo las lecturas de más de N segundos? Hoy el lector descarta
  las sesiones de menos de 10 segundos (`MIN_SESSION_MS` en `useReadingSession.ts`).

---

## 1. Desarrollo

### 1.1 Estadísticas de uso exportables: RF6, RF7

**Prioridad alta.** Es el objetivo principal de la propuesta (alimentar P6 Acreditación). BookOrbit
registra sesiones de lectura por usuario (`reading_sessions`, enviadas por el lector web vía
`useReadingSession`), pero sus estadísticas eran de la colección o del lector individual; no había una
vista administrativa de uso por título.

**Hecho:**

- [x] **Endpoint** `GET /api/v1/usage-stats/titles` (permiso `ViewUserActivity`): por título y período
      entrega n.º de consultas, n.º de lectores distintos y tiempo total de lectura.
  - Código en `server/src/modules/usage-stats/`; tipos en `packages/types/src/usage-stats.ts`.
  - Parámetros: `from`, `to` (`AAAA-MM-DD`), `page`, `pageSize`, `sortBy`, `sortDir`.
  - Sin fechas toma los últimos 30 días. Las fechas se interpretan en UTC y `to` incluye el día completo.
- [x] **Filtros** de biblioteca y colección (colección = carrera / tipo de bibliografía): `libraryId` y `collectionId`.
  - Sin `libraryId`, el reporte se limita a las bibliotecas que el admin puede ver.
  - Una colección privada de otro usuario responde 403: las colecciones de carreras deben ser **públicas**.
- [x] **Exportación a CSV para Excel:** `GET /api/v1/usage-stats/titles/export`, con los mismos filtros.
  - UTF-8 con BOM y separador `;` (Excel en español); minutos con coma decimal.
  - Descarga `uso-por-titulo_<desde>_<hasta>.csv` en streaming, por lotes de 500 títulos.
  - Títulos protegidos contra fórmulas de Excel.
- [x] **Pantalla** en Ajustes → Usuarios y acceso → "Uso por título" (`/settings/admin/usage-stats`),
      visible solo con `ViewUserActivity`.
  - `client/src/features/admin/TitleUsagePage.vue` y `composables/useTitleUsage.ts`.
  - Filtros de fechas, biblioteca y colección; orden por columna; paginación; botón "Exportar CSV".
  - Textos en `en.json` y `es.json` (`adminFeature.titleUsage`).
- [x] **Tests:** agregación y filtros (`usage-stats.repository.test.ts`), permiso y descarga CSV
      (`usage-stats.controller.test.ts`), formato CSV (`title-usage-csv.test.ts`) y composable del cliente.

**Pendiente:**

- [ ] Verificar que se registre la apertura de un PDF aunque se lea solo unos segundos. Hoy no queda sesión
      si dura menos de 10 s; si debe contar, agregar un evento de "consulta" al abrir el título
      (ver [Decisiones pendientes](#decisiones-pendientes)).
- [ ] Opcional para acreditación: desglose por tipo de usuario / carrera, si Keycloak envía esos grupos.
      Hoy BookOrbit usa los grupos solo para asignar permisos al iniciar sesión; no los guarda por usuario,
      así que el desglose requiere guardarlos (cambio en el servidor).

### 1.2 Ocultar funciones no pertinentes

**Prioridad media.** El informe pide quitar las funciones de uso personal. En vez de borrar código
(rompería los merges con upstream), se ocultan **primero por permisos**, y solo lo que siga visible igual
se oculta con un flag del fork.

**Evaluación** (revisión del código: menú lateral, menú de Ajustes, rutas y permisos del servidor).

Se ocultan **sin código**, solo con no asignar el permiso a los lectores:

| Función                            | Permiso que la controla                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| Kobo / KOReader                    | `KoboSync` / `KoreaderSync`                                                        |
| OPDS                               | `OpdsAccess` (además hay un interruptor global de OPDS en el servidor)             |
| Envío por correo a Kindle          | `EmailSend` / `ManageEmail`                                                        |
| Hardcover, Readwise, StoryGraph    | `HardcoverSync`, `ReadwiseSync`, `StorygraphSync`                                  |
| API keys                           | `ApiKeys`                                                                          |
| Solicitudes de libros              | `BookRequestAccess`                                                                |
| Indexadores y clientes de descarga | Solo admins (`ManageAppSettings`)                                                  |
| IA y guías de lectura              | Desactivadas por defecto; además `ManageAppSettings` y `LibraryGenerateStoryGuide` |
| Generar lectura en voz alta        | `LibraryGenerateReadAloud`                                                         |
| "Year review"                      | Solo existe para la app móvil (`mobile/year-review`); no aparece en la web         |

Se ven **igual para todos** (no dependen de un permiso):

| Función                                        | Situación                                                                              | Decisión                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------- |
| Logros (menú lateral, `/achievements`, avisos) | Cada usuario puede apagarlos en sus preferencias, pero vienen encendidos               | Ocultar con el flag                         |
| Texto a voz (Ajustes → Lectura → TTS)          | La página se ve para todos, pero no funciona sin un proveedor configurado por el admin | Ocultar con el flag, salvo que se configure |
| Novedades (`/whats-new`)                       | Notas de versión de BookOrbit, no le sirven al lector                                  | Ocultar con el flag (opcional)              |
| Estadísticas personales e historial de lectura | Muestran solo la lectura del propio usuario                                            | Mantener                                    |
| Anotaciones y subrayados                       | Uso personal, útil para estudiar                                                       | Mantener                                    |

**Propuesta:**

1. **Sin código:** definir un perfil "Lector" con los permisos mínimos y dejarlo como permisos iniciales de
   cuentas nuevas (Admin → Usuarios → valores por defecto). Las cuentas nuevas ya empiezan sin permisos.
2. **Con poco código:** flag de compilación del cliente `VITE_UMAG_MODE=true` que oculte del menú y de las
   rutas logros, texto a voz y novedades. Si además hay que bloquearlos en el servidor, el cambio es mayor.

**Hecho:**

- [x] Revisar que el onboarding y el dashboard no apunten a pantallas ocultas: no enlazan a ninguna de estas funciones.

**Pendiente:**

- [ ] Configurar el perfil "Lector" y los permisos iniciales, sin: `KoboSync`, `KoreaderSync`, `OpdsAccess`,
      `EmailSend`, `HardcoverSync`, `ReadwiseSync`, `StorygraphSync`, `ApiKeys`, `BookRequestAccess`,
      `LibraryDownload`, `LibraryGenerateReadAloud`, `LibraryGenerateStoryGuide`.
- [ ] Confirmar con un usuario de prueba (local y con Keycloak) que no recibe permisos de más y que esas pantallas no aparecen.
- [ ] Implementar `VITE_UMAG_MODE` para logros, texto a voz y novedades.
- [ ] Revisar si el botón de lectura en voz alta dentro del lector se ve sin un proveedor configurado.
- [ ] Al implementar el flag, documentar aquí qué quedó oculto y dónde está el interruptor.

### 1.3 Bloquear la descarga de archivos: RF4

**Prioridad alta.** Riesgo de derechos de autor: los lectores deben poder leer en el navegador, pero no descargar.

**Hecho:**

- [x] **Revisión de las vías de descarga** sin el permiso `LibraryDownload`:
  - Botones de descarga: se ocultan en la interfaz, y el servidor exige el permiso en `files/:id/download`,
    `audioless-epub/download`, `export`, `metadata-export` y `watch-download`.
  - OPDS, Kobo, KOReader, correo y API keys: cada uno exige su propio permiso (`OpdsAccess`, `KoboSync`,
    `KoreaderSync`, `EmailSend`, `ApiKeys`). Las cuentas nuevas empiezan sin permisos.
  - El lector de PDF no tiene botón de descargar ni de imprimir.
  - **Fuga encontrada:** `GET /api/v1/books/files/:id/serve` (la ruta que usa el lector) no pedía
    `LibraryDownload`. Como la sesión también va en cookie, bastaba con pegar esa URL en el navegador para
    abrir el PDF y guardarlo.
- [x] **Corrección:** `serveFile` en `server/src/modules/book/book.controller.ts` responde 403 si el navegador
      abre la ruta como página, `iframe`, `embed` u `object` (cabecera `Sec-Fetch-Dest` distinta de `empty`) y el
      usuario no tiene `LibraryDownload`. Los lectores piden el archivo con `fetch` y siguen funcionando.
      Tests en `book.controller.test.ts`.

**Límite conocido** (no se puede cerrar del todo):

- Para mostrar un PDF en el navegador hay que entregarle el archivo. Un usuario con conocimientos técnicos
  todavía puede sacarlo desde las herramientas de desarrollo (pestaña Red) o con un script que use su sesión.
- Los navegadores antiguos que no envían `Sec-Fetch-Dest` no quedan bloqueados.
- Cerrarlo del todo requeriría renderizar las páginas como imágenes en el servidor, que es un cambio grande.
- Para impedir la descarga casual basta con no asignar `LibraryDownload`, `OpdsAccess`, `KoboSync`,
  `KoreaderSync`, `EmailSend` ni `ApiKeys` a los lectores (ver 1.2).

**Pendiente:**

- [ ] Probar a mano: un usuario sin `LibraryDownload` lee un PDF normalmente, y la URL `.../files/<id>/serve`
      pegada en una pestaña nueva da 403.

### 1.4 Identidad institucional: RNF1

**Prioridad baja.** Imagen de la Biblioteca.

- [ ] Nombre visible "Repositorio Digital - Biblioteca Central UMAG", logo, favicon y colores.
- [ ] Mantener los créditos y el aviso de licencia de BookOrbit (AGPL, `NOTICE`, `ADDITIONAL_TERMS.md`).
- [ ] Enlace visible al código fuente del fork (obligación AGPL §13, ver 3.3).

### 1.5 Traducción al español: RNF1

**Prioridad media.** `client/src/locales/es.json` ya existe, pero tiene **12.646 de 15.520 claves** (faltan ~2.874).

**Hecho:**

- [x] Español como idioma por defecto para usuarios nuevos: `client/src/stores/locale.ts` parte en `es` si el
      usuario no eligió otro idioma (ya no usa el del navegador).

**Pendiente:**

- [ ] Completar las claves que faltan en las pantallas que se usan (lector, biblioteca, colecciones,
      Book Dock, admin, estadísticas nuevas). Las de funciones ocultas pueden quedar sin traducir.
- [ ] Idealmente subirlas a Crowdin del proyecto original en vez de mantenerlas solo en el fork
      (ver `docs/LOCALIZATION.md`), así no hay conflictos en cada merge.

---

## 2. Configuración

Funciones que BookOrbit ya trae; solo hay que configurarlas o verificarlas.

| Requerimiento                     | Qué hay que hacer                                                                                                                                                         | Dónde                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| RF1 Carga y revisión de metadatos | Configurar una carpeta de entrada **Book Dock** en el NAS y dar `BookDockAccess` / `ManageBookDock` a catalogadores.                                                      | `book-dock`, `library_docks`     |
| RF2 Bibliotecas y colecciones     | Crear bibliotecas: Libros digitalizados, Tesis, Mapas, Fotografías. Crear colecciones **públicas** por carrera / bibliografía básica y complementaria.                    | Admin → Bibliotecas, Colecciones |
| RF3 Búsqueda                      | Ya incluida (búsqueda por título, autor y metadatos). Solo verificar con PDFs escaneados (sin OCR los resultados dependen de los metadatos).                              | `search`                         |
| RF4 Lectura en navegador          | Lector web incluido. Ver 1.3 para bloquear descargas.                                                                                                                     | `reader`                         |
| RF5 Autenticación y permisos      | Acceso por biblioteca (`user_library_access`) y permisos por usuario (perfil "Lector", ver 1.2). Por grupo: mapeo de grupos de Keycloak (`oidc_group_mappings`, ver 2.1). | Admin → Usuarios, OIDC           |
| RF8 Enlace estable por título     | Verificar que la URL del libro (`/book/<id>`) no cambie al mover o editar el título y que redirija al login si no hay sesión. Esa URL va en la ficha MARC de Horizon.     | :                                |
| RNF2 Registro deshabilitado       | Dejar `allow_registration` en `false`.                                                                                                                                    | Admin → Ajustes de la app        |
| RNF2 Inicio de sesión único       | Conectar el Keycloak de la Universidad (ver 2.1). Luego `DISABLE_LOCAL_AUTH=true`, dejando un admin local de respaldo.                                                    | Admin → OIDC, `server/.env`      |
| RNF4 Móvil                        | La interfaz es responsive y PWA. Probar el lector de PDF en celular.                                                                                                      | :                                |

### 2.1 Inicio de sesión con Keycloak: RNF2, RF5

La Universidad usa un Keycloak como inicio de sesión único para todas sus páginas. Keycloak habla OIDC, y
BookOrbit ya trae soporte OIDC (`server/src/modules/auth/oidc/`): se configura en Admin → OIDC con la URL del
realm (`https://<keycloak>/realms/<realm>`), sin código nuevo. Como es inicio de sesión único, un estudiante que
ya entró a otra página de la UMAG entra a BookOrbit sin volver a escribir su clave.

**Qué hay que pedir a la DSI:**

- Registrar un cliente OIDC para BookOrbit (tipo confidencial, flujo _authorization code_) y entregar el
  `client_id`, el `client_secret` y la URL del realm.
- Agregar como URI de redirección `https://<URL pública de BookOrbit>/oauth2-callback` (la URL pública se define en 3.2).
- Que el token incluya `preferred_username`, `name` y `email`.
- **Grupos o roles en un claim de primer nivel.** BookOrbit solo lee los grupos desde un claim de primer nivel
  del token que sea una lista (por ejemplo `groups`). Keycloak por defecto pone los roles anidados en
  `realm_access.roles`, que BookOrbit no lee. Se resuelve con un _mapper_ en el cliente de Keycloak:
  "Group Membership" (con "Full group path" desactivado) o "User Realm Role" con nombre de claim `roles`.
- Opcional: activar el _backchannel logout_, que BookOrbit soporta, para que cerrar sesión en la UMAG la cierre también aquí.

**Tareas:**

- [ ] Confirmar con la DSI que se usará Keycloak y pedir los datos de arriba.
- [ ] Configurar el proveedor en Admin → OIDC y el claim de grupos.
- [ ] Mapear grupos a permisos (por ejemplo, un grupo de catalogadores → `BookDockAccess`). Los grupos de
      Keycloak asignan **permisos**; el acceso a cada biblioteca se sigue dando por usuario o con los valores
      por defecto de cuentas nuevas.
- [ ] Probar el inicio de sesión con una cuenta de estudiante y una de funcionario.
- [ ] Dejar `allow_registration` en `false` y, cuando funcione, `DISABLE_LOCAL_AUTH=true` con un admin local de respaldo.

---

## 3. Infraestructura y despliegue

Se hace con la DSI.

### 3.1 Servidor: RNF3

- [ ] NAS con RAID 5, Docker y `docker-compose.yml` del fork (app + PostgreSQL).
- [ ] Volúmenes de libros, Book Dock y datos fuera del contenedor.
- [ ] Respaldos periódicos: `pg_dump` de la base de datos + archivos, con copia al disco externo.
- [ ] Probar una restauración completa al menos una vez.

### 3.2 Red y acceso: RNF2

- [ ] Proxy inverso con HTTPS (certificado institucional) en la red universitaria.
- [ ] Revisar `.env.example`: URL pública, orígenes CORS, cookies seguras.

### 3.3 Publicación del fork: RNF5

- [ ] Repositorio público `ivnmansi/bookorbit-umag` (ya existe) con la licencia AGPL v3 intacta.
- [ ] Imagen Docker construida desde el fork (GitHub Actions → GHCR), en lugar de la imagen oficial.
- [ ] Desactivar o adaptar los workflows de upstream que no aplican (release, Crowdin, Codecov, App Store).

### 3.4 Migración del Drive

- [ ] Script o procedimiento para cargar los ~1.000 títulos del Drive al Book Dock por lotes.
- [ ] Planilla de correspondencia: título → enlace antiguo del Drive → enlace nuevo de BookOrbit,
      para actualizar las fichas MARC en Horizon.

---

## 4. Mantenimiento del fork: RNF6

- [ ] Rama `main` = upstream + cambios UMAG. Cada cambio del fork en un commit/PR propio con prefijo `umag:`.
- [ ] Sincronizar periódicamente: `git fetch upstream && git merge upstream/main`, correr `pnpm verify:fast` y los tests.
- [x] Mantener en este archivo la lista de archivos tocados por el fork (abajo).

### Archivos tocados por el fork

Al sincronizar con upstream, los conflictos solo pueden aparecer en los archivos **modificados**; los
**nuevos** son del fork.

| Archivo                                                           | Tipo       | Motivo                                  |
| ----------------------------------------------------------------- | ---------- | --------------------------------------- |
| `server/src/modules/usage-stats/**`                               | Nuevo      | 1.1 Endpoint y exportación              |
| `packages/types/src/usage-stats.ts`                               | Nuevo      | 1.1 Tipos compartidos                   |
| `client/src/features/admin/TitleUsagePage.vue`                    | Nuevo      | 1.1 Pantalla                            |
| `client/src/features/admin/composables/useTitleUsage.ts` (+ test) | Nuevo      | 1.1 Pantalla                            |
| `server/src/app.module.ts`                                        | Modificado | 1.1 Registra `UsageStatsModule`         |
| `server/src/modules/collection/collection.module.ts`              | Modificado | 1.1 Exporta `CollectionService`         |
| `packages/types/src/index.ts`                                     | Modificado | 1.1 Exporta los tipos nuevos            |
| `client/src/router/index.ts`                                      | Modificado | 1.1 Ruta `settings-admin-usage-stats`   |
| `client/src/features/settings/lib/settings-nav.ts`                | Modificado | 1.1 Entrada "Uso por título" en Ajustes |
| `client/src/locales/en.json`, `es.json`                           | Modificado | 1.1 Textos `adminFeature.titleUsage`    |
| `server/src/modules/book/book.controller.ts` (+ test)             | Modificado | 1.3 Bloqueo de `/serve` como página     |
| `client/src/stores/locale.ts` (+ test)                            | Modificado | 1.5 Español por defecto                 |
