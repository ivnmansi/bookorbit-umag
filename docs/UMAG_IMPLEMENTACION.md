# Fork UMAG: lista de implementación

## Decisiones pendientes

Afectan el diseño; conviene resolverlas antes de seguir desarrollando.

- **Inicio de sesión con el Keycloak de la Universidad** (en conversación con la DSI): es el inicio de sesión
  único de todas las páginas de la UMAG. Keycloak es un proveedor OIDC, así que BookOrbit lo soporta sin
  código nuevo (ver [2.1](#21-inicio-de-sesión-con-keycloak-rnf2-rf5)). Falta confirmar con la DSI que
  registren el cliente y qué grupos o roles pueden enviar (define RF5 y el desglose por carrera). Preguntar
  si el token puede traer la **carrera** del usuario; si no, pedir acceso a la API del SID3 para obtenerla.
  **Preguntar a Ariel** si Keycloak entrega la carrera.
- **Si Keycloak no se puede usar:** Google (cuentas `@umag.cl`) también habla OIDC y se configura igual, sin código;
  falta verificar cómo limitar el acceso solo a cuentas de la universidad. **LDAP no está soportado** por
  BookOrbit: usarlo sería desarrollo nuevo en el servidor. Antes de decidir, probar si la API de LDAP de la
  universidad responde (pendiente "ldap api test").
- **De dónde sale la carrera del usuario:** por ahora la llena un admin a mano, eligiendo de una lista temporal
  (`UMAG_CAREERS`). La lista oficial debe salir de la API del SID3 (hay que pedir acceso); la carrera de cada
  usuario, de Keycloak o del SID3. Pendiente
  (ver campo carrera en [1.6](#16-filtrar-libros-por-carrera)). Decidido: las estadísticas se filtran por carrera del libro **y**
  del lector.
- ¿Cuenta como "consulta" cada apertura o solo las lecturas de más de N segundos? Hoy el lector descarta
  las sesiones de menos de 10 segundos (`MIN_SESSION_MS` en `useReadingSession.ts`).

## Requerimientos a la Universidad

Lo que hay que pedir para poder hacer el piloto.

### A la DSI

**Servidor**

- **Máquina virtual** Linux (Ubuntu o Debian LTS) con Docker: 4 vCPU, 8 GB de RAM y 50 GB de disco.
- **~200 GB para los libros**, con RAID (en la VM o desde el NAS).
- **Acceso SSH** a la VM para el equipo (o VPN si está solo en la red interna).
- **Salida a internet** desde la VM, para descargar las imágenes Docker.
- **Respaldos:** dónde se guardan y por cuánto tiempo.

**Red**

- **Subdominio fijo**, por ejemplo `repositorio.biblioteca.umag.cl` (va en Keycloak y en las fichas MARC).
- **HTTPS** con certificado institucional.
- **Definir si se accede desde internet** o solo desde la red de la universidad. Se recomienda internet,
  para que los estudiantes lean desde la casa.

**Keycloak** (detalle en [2.1](#21-inicio-de-sesión-con-keycloak-rnf2-rf5))

- **Registrar un cliente OIDC** para BookOrbit y entregar `client_id`, `client_secret` y URL del realm.
- **Cuentas de prueba:** una de estudiante, una de funcionario y una de catalogador.
- **Lista de grupos o roles** que puede enviar el token.
- **¿El token puede incluir la carrera del usuario?** Si no, se obtiene de la API del SID3 (abajo).

**API del SID3** (hay que **pedir acceso**)

- **Lista oficial de carreras**, con un código estable por carrera. Reemplaza la lista temporal `UMAG_CAREERS`
  (ver [1.6](#16-filtrar-libros-por-carrera)).
- **Carrera de cada estudiante**, si Keycloak no la entrega en el token.
- Documentación de la API, URL, forma de autenticarse (credenciales de servicio) y límites de uso.

**Contacto**

- Un responsable técnico en la DSI para incidencias y actualizaciones.

### A la Biblioteca

- Acceso a la carpeta del Drive con los ~1.000 títulos.
- Bibliografía básica y complementaria de cada carrera (la lista de carreras sale del SID3).
- Quiénes serán catalogadores y quiénes verán las estadísticas.
- Alguien que pueda editar las fichas MARC en Horizon.
- Logo, colores y nombre oficial del repositorio.

### A Acreditación

- Formato y cada cuánto se necesita el reporte de uso (por carrera del libro y del lector).

## Cómo levantar el fork

El modo UMAG (`UMAG_MODE`) oculta logros, texto a voz y novedades (ver [1.2](#12-ocultar-funciones-no-pertinentes)).
El cliente lo fija **al compilar** y el servidor lo lee **al arrancar**, por eso se configura en dos lugares.

### En desarrollo

1. Base de datos: `docker compose -f docker-compose.dev.yml up -d`.
2. Primera vez: `cp server/.env.example server/.env`, `pnpm install` y `cd server && pnpm db:migrate`.
3. Activar el modo UMAG:
   - En `server/.env`: `UMAG_MODE=true`.
   - Crear `client/.env` con `VITE_UMAG_MODE=true`.
4. Opcional: en `server/.env`, la lista de carreras que el admin puede asignar a un usuario, separadas por `;`
   (algunos nombres llevan coma): `UMAG_CAREERS=Medicina;Enfermería;Derecho`.
5. `pnpm dev` desde la raíz. Si se cambia cualquiera de estas variables, reiniciar `pnpm dev`.

### En producción (Docker)

La imagen oficial de BookOrbit no trae el código del fork: hay que construir la propia.

1. Construir la imagen con el modo UMAG:

   ```bash
   docker build --build-arg UMAG_MODE=true -t bookorbit-umag:latest .
   ```

   El `Dockerfile` pasa el argumento al cliente (`VITE_UMAG_MODE`) y lo deja como variable `UMAG_MODE` del
   servidor dentro de la imagen. No hace falta ponerlo también en el `.env`.

2. Preparar el `.env` de la raíz (primera vez: `cp .env.example .env`) y apuntar a la imagen construida:

   ```
   APP_IMAGE=bookorbit-umag:latest
   UMAG_CAREERS=Medicina;Enfermería;Derecho
   ```

   `UMAG_CAREERS` se lee al iniciar el servidor (no hace falta reconstruir la imagen; basta con reiniciar el
   contenedor). Sin ella, el campo carrera no aparece.

3. Levantar: `docker compose up -d`.

Para **apagar** el modo UMAG hay que volver a construir la imagen sin `--build-arg UMAG_MODE=true`. Poner
`UMAG_MODE=false` en el `.env` solo afecta al servidor: el cliente seguiría ocultando esas funciones.

Cuando exista la imagen del fork en GHCR (ver [3.3](#33-publicación-del-fork-rnf5)), el workflow que la construye debe
pasar `UMAG_MODE=true` como `build-args`, y `APP_IMAGE` apuntará a esa imagen.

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
- [x] Filtro por **carrera del lector** en "Uso por título": parámetro `career`, en pantalla y en el CSV (detalle
      en [1.6](#16-filtrar-libros-por-carrera)).
- [ ] **Enviar las estadísticas a la plataforma web de la Biblioteca** (repositorio
      `Dysnomia9/BiblioUMAG_publico_web_v2`), manteniendo también las de BookOrbit. Lo más simple: que esa
      plataforma **lea** el endpoint que ya existe (`GET /api/v1/usage-stats/titles`, o el CSV) con una API key de una
      cuenta de servicio con `ViewUserActivity`, en vez de que BookOrbit le envíe datos. Así no hay código nuevo en el
      fork. Falta: revisar qué formato espera esa plataforma y verificar que una API key pueda llamar a ese endpoint.
- [ ] **Historial de acciones:** BookOrbit ya tiene un registro de auditoría (Admin → Registro de auditoría,
      permiso `ViewAuditLog`) con las acciones de administración (ediciones, eliminaciones, cambios de permisos,
      etc.). Las lecturas quedan en `reading_sessions`. Revisar si con eso alcanza o si se pide registrar algo más.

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
2. **Con poco código:** flag `UMAG_MODE=true` (hecho, ver abajo) que oculte del menú y de las
   rutas logros, texto a voz y novedades. Si además hay que bloquearlos en el servidor, el cambio es mayor.

**Hecho:**

- [x] Revisar que el onboarding y el dashboard no apunten a pantallas ocultas: no enlazan a ninguna de estas funciones.
- [x] **Flag `UMAG_MODE`** para logros, texto a voz y novedades.
  - **Interruptor:** `UMAG_MODE`; cómo activarlo en desarrollo y en Docker en
    [Cómo levantar el fork](#cómo-levantar-el-fork).
  - Constante del cliente en `client/src/lib/umag.ts`; en el servidor, `appConfig.umagMode`.
  - **Logros:** fuera del menú lateral y de Ajustes → Cuenta; `/achievements` redirige al perfil; sin la
    categoría en Notificaciones. El servidor deja de otorgarlos (`UserService.isAchievementEnabled` devuelve
    `false`), así que tampoco llegan avisos de "logro desbloqueado".
  - **Texto a voz:** fuera de Ajustes → Lectura; `/settings/tts` redirige al inicio; el lector EPUB no muestra el
    botón ni la opción en la selección de texto. También se ocultan las narraciones EPUB3 con audio incluido
    (media overlays), porque comparten el mismo botón.
  - **Novedades:** no se abre el aviso de versión nueva; fuera del pie del menú, del menú de ayuda, de la paleta
    de comandos y de Notificaciones; `/whats-new` redirige al inicio.
- [x] **Botón de lectura en voz alta en el lector:** se veía en todo EPUB aunque no hubiera proveedor (al pulsarlo
      solo mostraba un error; no hay voz del navegador de respaldo). En PDF nunca aparece. Con el flag queda oculto.

**Pendiente:**

- [ ] Configurar el perfil "Lector" y los permisos iniciales, sin: `KoboSync`, `KoreaderSync`, `OpdsAccess`,
      `EmailSend`, `HardcoverSync`, `ReadwiseSync`, `StorygraphSync`, `ApiKeys`, `BookRequestAccess`,
      `LibraryDownload`, `LibraryGenerateReadAloud`, `LibraryGenerateStoryGuide`.
- [ ] Confirmar con un usuario de prueba (local y con Keycloak) que no recibe permisos de más y que esas pantallas no aparecen.
- [ ] Probar una compilación con `UMAG_MODE=true` y revisar a mano que no aparezcan logros, texto a voz ni novedades.

**Encontrado con un usuario de prueba (lector sin permisos):**

- [x] **Anotaciones, pantalla vacía:** las tarjetas "Sincronizar con Kobo" y "Sincronizar KOReader" solo aparecen
      con `KoboSync` / `KoreaderSync` (`HubEmptyStage.vue`).
- [x] **Pie del menú lateral:** con `UMAG_MODE` se ocultan la estrella de GitHub, el corazón de donaciones y los
      enlaces a las apps móviles (`SidebarFooterBar.vue`).
- [x] **Estadísticas → "Estadísticas de la biblioteca":** con `UMAG_MODE` la pestaña solo aparece con
      `LibraryEditMetadata` o `ManageLibraries` (catalogadores y admin); un lector ve solo "Mi lectura"
      (`StatisticsPage.vue`). Es solo de interfaz: el endpoint sigue respondiendo, pero los datos son de las
      bibliotecas a las que el usuario ya tiene acceso.
- [x] **Alcances inteligentes (SmartScopes):** se mantienen (sirven para guardar filtros al estudiar). En español
      pasan a llamarse **"Filtros guardados"**: se entiende mejor y cabe en el menú lateral.
- [x] **Nombre cortado en el menú lateral:** el logo ahora va en dos líneas, "REPOSITORIO" chico arriba y "UMAG"
      grande abajo (`AppSidebar.vue`).
- [x] **Panel de control:** con `UMAG_MODE` el único widget es **Actualmente leyendo**. Se quitan racha, objetivo,
      ADN de lectura, reto mensual, gemas olvidadas, destacado del día, ritmo de lectura, puntuación de diversidad
      y los que vienen apagados (resumen de biblioteca, proyección del año, larga espera). Tampoco aparecen en
      "Personalizar el panel" ni en configuraciones ya guardadas (`useDashboardWidgets.ts`, test en
      `useDashboardWidgets.umag.test.ts`).
- [ ] Revisar si hay más pantallas con el mismo problema recorriendo la app completa con el usuario de prueba.

La barra flotante de abajo al centro (íconos de Vue) es Vue DevTools: solo aparece con `pnpm dev`, no en la imagen
de producción.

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

Los términos adicionales de BookOrbit (`ADDITIONAL_TERMS.md`) obligan a una versión modificada a: no usar
"BookOrbit" ni su logo como nombre o marca principal (§4), decir que es una versión modificada con una fecha de
modificación (§3), ofrecer su propio código fuente (§2) y mantener visible el aviso "Powered by BookOrbit" (§1).
Por eso el cambio de nombre se aplica siempre, no depende de `UMAG_MODE`.

**Hecho:**

- [x] **Nombre:** "Repositorio UMAG" en la pestaña del navegador (`client/src/lib/page-title.ts`, `index.html`),
      el menú lateral (`AppSidebar.vue`) y la pantalla de inicio de sesión (`AuthPlate.vue`, con "Biblioteca
      Central UMAG" debajo). Nombre completo "Repositorio Digital - Biblioteca Central UMAG" en la app instalable
      (`vite.config.ts`, manifiesto PWA) y en la cabecera de los correos del sistema (`system-mail.service.ts`).
- [x] **Logo provisional:** el ícono Orbit de BookOrbit se cambió por el ícono "Library" de Lucide en el menú
      lateral, el favicon y los íconos de la app (`client/public/pwa-icon-source.svg`, regenerados con
      `pnpm generate-pwa-icons`).
- [x] **Créditos de BookOrbit:** "Powered by BookOrbit" con enlace al proyecto original, copyright, licencia y
      términos adicionales siguen en "Acerca de" (menú de ayuda) y al pie de la pantalla de inicio de sesión. En
      español "Powered by BookOrbit" quedó sin traducir, igual que el texto exigido.
- [x] **Versión modificada:** "Acerca de" muestra "Esta es una versión modificada de BookOrbit y no es una versión
      oficial de BookOrbit." y la fecha de compilación (`__BUILD_DATE__`, definida en `vite.config.ts`).
- [x] **Código fuente del fork:** el botón "Código fuente" de "Acerca de" apunta a
      `https://github.com/ivnmansi/bookorbit-umag` (`LegalNotices.vue`).

**Pendiente:**

- [ ] Logo oficial y colores de la Biblioteca (ver [Requerimientos](#a-la-biblioteca)). Para el logo: reemplazar
      `client/public/pwa-icon-source.svg`, correr `pnpm generate-pwa-icons` en `client/`, y cambiar el ícono de
      `AppSidebar.vue`. Los colores van en los tokens de `client/src/assets/main.css` y en `theme_color` de
      `vite.config.ts`.
- [ ] El enlace al código apunta a la rama principal del fork, no a la versión exacta que corre. Si se exige la
      versión exacta (§2), enlazar al tag o commit de la imagen cuando exista el build en GHCR (ver 3.3).
- [ ] Textos que todavía dicen "BookOrbit" dentro de pantallas: la mayoría son de funciones ocultas (Kobo,
      KOReader, OPDS). Revisar las que sí ven los lectores al completar la traducción (1.5).
- [ ] Probar a mano con un build completo (`pnpm build` en `client/` o la imagen Docker): que "Repositorio UMAG" no
      se corte en el menú lateral (escritorio y móvil), que se vean el nuevo favicon y el ícono de la app instalable,
      y que "Acerca de" muestre el aviso de versión modificada con la fecha.

### 1.5 Traducción al español: RNF1

**Prioridad media.** `client/src/locales/es.json` tenía **12.673 de 15.547 claves** (faltaban 2.874). Ahora tiene
**13.952**: faltan 1.595, todas de funciones que el fork oculta o no usa.

**Hecho:**

- [x] Español como idioma por defecto para usuarios nuevos: `client/src/stores/locale.ts` parte en `es` si el
      usuario no eligió otro idioma (ya no usa el del navegador).
- [x] **Traducidas 1.279 claves** de las pantallas que se usan: lector (PDF, cómics, notas), biblioteca, filtros y
      orden, ediciones, series, géneros y etiquetas, subrayados, historial de lectura, Book Dock, tareas en segundo
      plano, administración de usuarios y permisos, auditoría, resumen de configuración y notificaciones.
  - Se revisó el catálogo del proyecto original (upstream): no tenía estas claves en español (solo 13 de las 1.279).
  - `pnpm validate:locales` pasa (variables y plurales correctos).
- [x] Test `AuthAppearanceToolbar.spec.ts` actualizado: ahora espera "Español" como idioma inicial.
- [x] `client/vitest.config.ts` fija `VITE_UMAG_MODE=false` en los tests, para que un `client/.env` local con el modo
      UMAG activo no los haga fallar.

**Quedan sin traducir** (a propósito): solicitudes de libros, IA y guías de lectura, Kobo, KOReader, OPDS,
Hardcover, Readwise, StoryGraph, logros, novedades, texto a voz y lectura en voz alta. Se ven en inglés solo si se
activan.

### 1.6 Filtrar libros por carrera

**Prioridad media.** Que un estudiante pueda ver los libros de su carrera.

**Propuesta: usar colecciones, sin agregar un campo nuevo a los libros.** BookOrbit ya permite que un libro esté
en varias colecciones, filtrar la biblioteca por colección y filtrar el reporte de uso por colección (1.1). Una
colección pública por carrera (por ejemplo "Medicina", "Enfermería") resuelve el filtro sin código.

Alternativas descartadas:

- **Campo personalizado "Carrera"** (Admin → Metadatos personalizados): ya existe y se puede filtrar, pero solo
  admite un valor por libro (texto, número, fecha, URL o sí/no), y un libro suele servir a varias carreras.
- **Agregar una columna nueva a los libros:** requiere migración, cambios en servidor y cliente, y choca con los
  merges de upstream. No aporta nada sobre las colecciones.

**Pendiente:**

- [ ] Crear una colección **pública** por carrera (y, si se pide, por bibliografía básica / complementaria).
- [ ] Asignar los libros a sus colecciones (se puede hacer en lote desde la selección de libros).
- [ ] Probar con el usuario de prueba que un lector ve las colecciones y puede filtrar por ellas.

**Estadísticas de uso por carrera.** "Por carrera" puede significar dos cosas, y cambian mucho el trabajo:

| Qué se quiere saber                                                                         | Estado                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Por carrera del libro:** cuánto se usan los libros de la colección de Medicina.           | **Ya funciona.** "Uso por título" tiene el filtro de colección (`collectionId`, ver 1.1), en pantalla y en el CSV. Basta con crear las colecciones de arriba.              |
| **Por carrera del lector:** cuánto leen los estudiantes de Medicina, sea cual sea el libro. | **Hecho.** "Uso por título" tiene el filtro "Carrera del lector" (`career`), en pantalla y en el CSV. Cuenta las sesiones de los usuarios que tienen esa carrera asignada. |

Se necesitan **las dos**. La primera solo pide crear y llenar las colecciones; la segunda necesita el campo
carrera en usuarios.

**Campo carrera en usuarios:**

**Hecho:**

- [x] Columna `career` (texto, opcional) en la tabla `users`, migración `0179_user_career.sql`.
- [x] **Temporal:** la lista de carreras se configura en el servidor con `UMAG_CAREERS` (separadas por `;`, ver
      [Cómo levantar el fork](#cómo-levantar-el-fork)), mientras no haya acceso a la API del SID3.
- [x] `GET /api/v1/users/careers` devuelve la lista (con `ManageUsers` o `ViewUserActivity`).
- [x] **La llena un admin** en Admin → Usuarios, al crear o editar un usuario, con un select de la lista fija. El
      servidor rechaza una carrera que no esté en la lista (400). El usuario no la puede editar. Las cuentas
      compartidas no tienen carrera.
- [x] Si se quita una carrera de `UMAG_CAREERS`, los usuarios que ya la tenían la conservan y el formulario la sigue
      mostrando, pero no se puede asignar a nadie nuevo ni filtrar por ella.
- [x] Filtro "Carrera del lector" en "Uso por título" (endpoint, CSV, pantalla). Solo aparece si hay carreras
      configuradas.
- [x] Tests: config, validación en `user.service` y `usage-stats.service`, la consulta del repositorio y el
      formulario de usuario.

**Pendiente:**

- [ ] **Obtener la lista de carreras de la API del SID3** en lugar de `UMAG_CAREERS` (pedir acceso, ver
      [Requerimientos](#requerimientos-a-la-universidad)). Basta con cambiar de dónde sale la lista en el servidor
      (`UserService.careers()`, con caché): el endpoint `GET /api/v1/users/careers` y el cliente no cambian.
- [ ] Al pasar al SID3, guardar el **código** de la carrera, no solo el nombre: si el SID3 renombra una carrera, los
      usuarios no quedan con el nombre viejo. Hoy se guarda el nombre.
- [ ] Mientras tanto, si se usa `UMAG_CAREERS` en producción, escribir los nombres siempre igual: si se corrige uno,
      hay que actualizar a mano los usuarios que tenían el anterior.
- [ ] Asignar la carrera a los usuarios. No hay carga masiva: con muchos estudiantes, se necesitaría una (por
      ejemplo, un CSV) o esperar a que venga de Keycloak.
- [ ] Más adelante, cuando se resuelva Keycloak: llenarla al iniciar sesión desde un claim del token (o desde el
      SID3), y que el admin solo corrija. Pendiente en [Decisiones pendientes](#decisiones-pendientes).
- [ ] Con el campo listo, la opción de que cada estudiante vea solo su carrera (tarea de arriba) queda al alcance.
- [ ] Probar en pantalla: asignar una carrera, leer un libro con ese usuario y filtrar "Uso por título" por ella.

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

- [ ] Máquina virtual de la DSI con Docker y `docker-compose.yml` del fork (app + PostgreSQL); libros en
      almacenamiento con RAID 5 (ver [Requerimientos](#requerimientos-a-la-universidad)).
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
