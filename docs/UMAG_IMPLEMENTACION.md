# Fork UMAG: lista de implementación

Lista de trabajo del fork de BookOrbit para el **repositorio digital de la Biblioteca Central UMAG**
(Propuesta 1 del informe, cap. 6). Cada tarea se vincula con un requerimiento del informe (RF/RNF).

La Propuesta 2 (tótem de ingreso) no usa BookOrbit y queda fuera de este fork.

Leyenda: **Desarrollo** = código nuevo en el fork · **Config** = BookOrbit ya lo trae, solo hay que
configurarlo o verificarlo · **Infra** = NAS, red o despliegue (con la DSI).

> Regla del fork (RNF6): cambios chicos, aislados y documentados aquí, para poder seguir haciendo
> `git merge upstream/main` sin conflictos grandes.

---

## 1. Desarrollo (código nuevo)

### 1.1 Estadísticas de uso agregadas y exportables: RF6, RF7 · prioridad alta

Es el objetivo principal de la propuesta (alimentar P6 Acreditación). Hoy BookOrbit registra sesiones
de lectura por usuario (`reading_sessions`, enviadas por el lector web vía `useReadingSession`), pero
sus estadísticas (`server/src/modules/statistics`, `user-statistics`) son de la colección o del lector
individual. No existe una vista administrativa de uso por título.

- [x] Endpoint de administración (permiso `ViewUserActivity` o uno nuevo) que agregue `reading_sessions`
      por **título** y **período**: n.º de consultas, n.º de lectores distintos y tiempo total de lectura.
      Hecho: `GET /api/v1/usage-stats/titles?from=AAAA-MM-DD&to=AAAA-MM-DD&page&pageSize&sortBy&sortDir`
      en `server/src/modules/usage-stats/` (tipos en `packages/types/src/usage-stats.ts`). Sin fechas toma
      los últimos 30 días; las fechas se interpretan en UTC y `to` incluye el día completo.
- [x] Filtros: rango de fechas, biblioteca y colección (colección = carrera / tipo de bibliografía).
      Hecho: parámetros `from`, `to`, `libraryId` y `collectionId` en el mismo endpoint. Sin `libraryId`
      el reporte se limita a las bibliotecas que el admin puede ver. Una colección privada de otro usuario
      responde 403, así que las colecciones de carreras deben crearse como **públicas**.
- [x] Exportación a **CSV compatible con Excel** (UTF-8 con BOM, separador `;` para Excel en español).
      Seguir el patrón existente de `audit-log/export` (`server/src/modules/audit/audit.controller.ts`).
      Hecho: `GET /api/v1/usage-stats/titles/export` con los mismos filtros (`from`, `to`, `libraryId`,
      `collectionId`). Descarga `uso-por-titulo_<desde>_<hasta>.csv` en streaming, por lotes de 500 títulos
      ordenados por ID de libro. Minutos con coma decimal y títulos protegidos contra fórmulas de Excel.
- [ ] Opcional para acreditación: desglose por tipo de usuario / carrera, si llega desde los grupos OIDC.
- [x] Pantalla en el panel de administración (`client/src/features/admin`) con la tabla y el botón de exportar.
      Hecho: Ajustes → Usuarios y acceso → "Uso por título" (`/settings/admin/usage-stats`), visible solo con
      `ViewUserActivity`. `TitleUsagePage.vue` + `composables/useTitleUsage.ts`: filtros de fechas, biblioteca y
      colección, orden por columna, paginación y botón "Exportar CSV". Textos en `en.json` y `es.json`
      (`adminFeature.titleUsage`). Archivos tocados de upstream: `router/index.ts` y `settings/lib/settings-nav.ts`.
- [ ] Tests del repositorio (consulta de agregación) y del controlador (permiso y formato CSV).
- [ ] Verificar que se registre la apertura de un PDF aunque el usuario lo lea solo unos segundos.
      Si no queda una sesión, agregar un evento de "consulta" al abrir el título.

### 1.2 Desactivar funciones no pertinentes · prioridad media

El informe pide quitar las funciones de uso personal. Lo más limpio es ocultarlas con un único flag
del fork (p. ej. `UMAG_MODE=true`) en lugar de borrar código, para no romper los merges con upstream.

- [ ] Ocultar en la interfaz y deshabilitar en el servidor:
  - [ ] Sincronización con Kobo (`kobo`) y KOReader (`koreader`).
  - [ ] Envío por correo a Kindle/dispositivos (`email`, `delivery`).
  - [ ] Hardcover, Readwise y StoryGraph.
  - [ ] Solicitudes de libros e indexadores/descargas (`book-requests`, `download-clients`).
  - [ ] OPDS y API keys para usuarios lectores.
  - [ ] Funciones de IA, lectura en voz alta, logros y "year review" (revisar cuáles sirven; por defecto ocultar).
- [ ] Revisar que el onboarding y el dashboard no apunten a pantallas ocultas.
- [ ] Documentar en este archivo qué quedó oculto y dónde está el interruptor.

> Gran parte se puede lograr **sin código**, solo sin asignar los permisos (`KoboSync`, `KoreaderSync`,
> `EmailSend`, `OpdsAccess`, `ApiKeys`, etc.) a los lectores. Usar el flag solo para lo que siga visible igual.

### 1.3 Bloquear la descarga de archivos: RF4, riesgo de derechos de autor · prioridad alta

- [x] Confirmar que, sin el permiso `LibraryDownload`, el lector web funciona y no hay otra vía de
      descarga (botón "descargar", OPDS, exportes, URL directa del archivo, envío por correo).
      Revisado: - Botones de descarga en la interfaz: se ocultan sin `LibraryDownload`, y el servidor exige el permiso en
      `files/:id/download`, `audioless-epub/download`, `export`, `metadata-export` y `watch-download`. - OPDS, Kobo, KOReader, correo y API keys: cada uno exige su propio permiso (`OpdsAccess`, `KoboSync`,
      `KoreaderSync`, `EmailSend`, `ApiKeys`). Los permisos iniciales de cuentas nuevas vienen vacíos. - El lector de PDF no tiene botón de descargar ni de imprimir. - **Fuga encontrada:** `GET /api/v1/books/files/:id/serve` (la ruta que usa el lector) no pedía
      `LibraryDownload`, y como la sesión también va en cookie, bastaba con pegar esa URL en el navegador para
      abrir el PDF y guardarlo.
- [x] Si el lector de PDF entrega el archivo completo al navegador, evaluar si hace falta algo más
      (por ejemplo, impedir la descarga directa desde el endpoint del archivo). Documentar el límite.
      Hecho: `serveFile` en `server/src/modules/book/book.controller.ts` responde 403 si el navegador abre la
      ruta como página, `iframe`, `embed` u `object` (cabecera `Sec-Fetch-Dest` distinta de `empty`) y el usuario
      no tiene `LibraryDownload`. Los lectores piden el archivo con `fetch` y siguen funcionando. Tests en
      `book.controller.test.ts`.
      **Límite (documentado, no se puede cerrar del todo):** para mostrar un PDF en el navegador hay que
      entregarle el archivo. Un usuario con conocimientos técnicos todavía puede sacarlo desde las herramientas de
      desarrollo (pestaña Red) o con un script que use su cookie de sesión. También quedan fuera los navegadores
      antiguos que no envían `Sec-Fetch-Dest`. Cerrarlo del todo requeriría renderizar las páginas como imágenes en el
      servidor, que es un cambio grande. Para el uso previsto (impedir la descarga casual) basta con:
      no asignar `LibraryDownload`, `OpdsAccess`, `KoboSync`, `KoreaderSync`, `EmailSend` ni `ApiKeys` a los lectores,
      y dejar vacíos los permisos iniciales (Admin → Usuarios → valores por defecto de cuentas nuevas).

### 1.4 Identidad institucional: RNF1, imagen de la Biblioteca · prioridad baja

- [ ] Nombre visible "Repositorio Digital - Biblioteca Central UMAG", logo, favicon y colores.
- [ ] Mantener los créditos y el aviso de licencia de BookOrbit (AGPL, `NOTICE`, `ADDITIONAL_TERMS.md`).
- [ ] Enlace visible al código fuente del fork (obligación AGPL §13, ver 3.3).

### 1.5 Traducción al español: RNF1 · prioridad media

`client/src/locales/es.json` ya existe, pero tiene **12.646 de 15.520 claves** (faltan ~2.874).

- [ ] Completar las claves que faltan en las pantallas que se usan (lector, biblioteca, colecciones,
      Book Dock, admin, estadísticas nuevas). Las de funciones ocultas pueden quedar sin traducir.
- [ ] Idealmente subirlas a Crowdin del proyecto original en vez de mantenerlas solo en el fork
      (ver `docs/LOCALIZATION.md`), así no hay conflictos en cada merge.
- [x] Dejar el español como idioma por defecto para usuarios nuevos.
      Hecho: `client/src/stores/locale.ts` parte en `es` si el usuario no eligió otro idioma (ya no usa el del navegador).

---

## 2. Configuración (ya existe en BookOrbit)

| Requerimiento                     | Qué hay que hacer                                                                                                                                                     | Dónde                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| RF1 Carga y revisión de metadatos | Configurar una carpeta de entrada **Book Dock** en el NAS y dar `BookDockAccess` / `ManageBookDock` a catalogadores.                                                  | `book-dock`, `library_docks`     |
| RF2 Bibliotecas y colecciones     | Crear bibliotecas: Libros digitalizados, Tesis, Mapas, Fotografías. Crear colecciones por carrera / bibliografía básica y complementaria.                             | Admin → Bibliotecas, Colecciones |
| RF3 Búsqueda                      | Ya incluida (búsqueda por título, autor y metadatos). Solo verificar con PDFs escaneados (sin OCR los resultados dependen de los metadatos).                          | `search`                         |
| RF4 Lectura en navegador          | Lector web incluido. Ver 1.3 para bloquear descargas.                                                                                                                 | `reader`                         |
| RF5 Autenticación y permisos      | Acceso por biblioteca (`user_library_access`) y permisos por usuario. Por grupo: mapeo de grupos OIDC (`oidc_group_mappings`).                                        | Admin → Usuarios, OIDC           |
| RF8 Enlace estable por título     | Verificar que la URL del libro (`/book/<id>`) no cambie al mover o editar el título y que redirija al login si no hay sesión. Esa URL va en la ficha MARC de Horizon. | :                                |
| RNF2 Registro deshabilitado       | Dejar `allow_registration` en `false`.                                                                                                                                | Admin → Ajustes de la app        |
| RNF2 OIDC institucional           | Configurar el proveedor de la Universidad (si la DSI lo tiene). Luego `DISABLE_LOCAL_AUTH=true`, dejando un admin local de respaldo.                                  | Admin → OIDC, `server/.env`      |
| RNF4 Móvil                        | La interfaz es responsive y PWA. Probar el lector de PDF en celular.                                                                                                  | :                                |

---

## 3. Infraestructura y despliegue (con la DSI)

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
- [ ] Mantener en este archivo la lista de archivos tocados por el fork.

---

## Orden sugerido

1. **1.1 Estadísticas exportables**: es lo que justifica la propuesta frente a acreditación.
2. **1.3 Bloqueo de descargas** + configuración de permisos (sección 2).
3. **1.2 Ocultar funciones** (primero por permisos, luego el flag para lo que siga visible).
4. **1.5 Español** y **1.4 Identidad**.
5. Infraestructura, piloto con una carrera y migración (secciones 3.x), según el plan del informe.

## Por validar antes de desarrollar

- ¿La UMAG tiene un proveedor OIDC (Google Workspace, Microsoft Entra, etc.)? Define RF5 y el desglose por carrera.
- ¿Acreditación necesita el uso por **carrera del lector** o por **colección del libro**? Cambia la consulta de 1.1.
- ¿Cuenta como "consulta" cada apertura o solo las lecturas de más de N segundos?
