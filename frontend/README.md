# Octano

Frontend del sistema de gestión de talleres mecánicos en **Nuxt 4 + Vue 3**, conectado a la API de Octano.

## Iniciar

Ejecutar los siguientes comandos desde la carpeta `frontend/`.

```sh
npm install
npm run dev
```

```sh
npm run build
npm run preview
```

## Verificación

Las ocho capturas del login en `public/auth/` muestran la interfaz actual con datos ficticios. Para renovarlas, compilar y ejecutar `node tests/otros/capture-auth-previews.mjs` desde `frontend/`; requiere Chrome instalado (se puede indicar su ejecutable con `PREVIEW_CHROME`). El script usa un perfil temporal aislado y respuestas de prueba, sin consultar ni modificar bases reales. `SystemPreview.vue` versiona las URLs para renovar también la caché del navegador al publicar imágenes nuevas.

La compilación se comprueba con `npm run build`. Las pruebas unitarias del frontend usan Jest y Vue Test Utils:

```sh
npm test
npm run test:watch
npm run test:coverage
npm run test:performance
```

Jest ejecuta `tests/unit/**/*.test.js`. Los tests de `tests/otros/` se ejecutan con Node. Las pruebas de la antigua base local fueron retiradas; los fixtures que necesitan las pruebas API se mantienen únicamente dentro de `tests/`.

## Recorrido

- Dashboard con totales operativos, órdenes en proceso y espera, turnos pendientes del día y alertas de stock. Administración también consulta cobros del mes y saldos pendientes.
- Agenda diaria y semanal: crear, editar, cancelar y registrar ingreso de turnos, con validación de disponibilidad en el servidor.
- Clientes: alta, edición, búsqueda y archivo lógico.
- Vehículos: registro, búsqueda, ficha técnica y QR con historial de servicios finalizados.
- Órdenes: creación, asignación de mecánico y puesto, checklist, diagnóstico, fotos, observaciones, consumo de repuestos compatibles, finalización y entrega.
- Inventario: búsqueda, compatibilidad según el catálogo real, filtros de stock, altas y movimientos registrados en el servidor.
- Presupuestos: cotización y conversión a orden.
- En Presupuestos y OT, seleccionar Service o Distribución autocompleta el detalle del trabajo. Si se seleccionan ambos, combina las dos descripciones; solo actualiza texto vacío o igual al generado para la selección anterior, conservando las descripciones personalizadas, incluidas las cargadas desde la API.
- El apartado Anulados de Presupuestos reúne tanto `RECHAZADO` como `ANULADO`, en tarjetas y tabla. Ambos se excluyen de Activos; se conserva el estado original de cada presupuesto en la API.
- Los buscadores de repuestos de órdenes, presupuestos y facturación consultan la API con el vehículo seleccionado: ofrecen repuestos de uso general y compatibles por modelo/versión. Al cambiar de vehículo descartan el catálogo pendiente. Los renglones históricos de presupuestos y comprobantes se conservan sin agregarse a las nuevas sugerencias si ya no son compatibles.
- Facturación: comprobantes internos conectados a la API, pagos parciales o totales, saldos y PDF sin validez fiscal.

## Alcance

Al abrir o recargar el frontend, `app.vue` envía una única petición `GET /api/health` desde el navegador. El proxy la reenvía al backend configurado en `NUXT_BACKEND_URL`, sin caché, para despertar el servicio si Render lo suspendió. La petición no bloquea la interfaz ni se reintenta automáticamente; los formularios conservan su manejo habitual de errores. Esto requiere desplegar también el endpoint de health del backend y no elimina el tiempo de arranque en frío. No mantiene el servicio activo después de cerrar la app.

El registro, el inicio y el cierre de sesión usan la API de Octano. Para ingresar con una cuenta real, iniciá PostgreSQL y ejecutá `npm run backend` desde la raíz de este repositorio. En otra terminal, ejecutá `npm run dev` en `frontend/`. Nuxt llama al backend en `http://127.0.0.1:8080`. Si la dirección cambia, configurá `NUXT_BACKEND_URL` en el proceso de Nuxt. Para desplegar autenticación se necesita el servidor de Nuxt (`npm run build`), ya que reenvía las solicitudes a Spring Boot.

El ingreso es exclusivamente con una cuenta real; el acceso con datos locales de demostración fue eliminado. La navegación se muestra según el rol del usuario. Facturación usa los endpoints `/api/comprobantes` y `/api/cobros` del backend: genera facturas A/B/C simuladas desde órdenes finalizadas, permite pagos parciales y consulta saldos. El CAE es fijo y simulado; los documentos no tienen validez fiscal ni se integran con ARCA.

Órdenes de trabajo usa la API para listar, crear, planificar, registrar ingreso, iniciar, gestionar tareas, materiales y fotos, finalizar y cancelar. El mecánico consulta y trabaja sobre sus órdenes desde `/mecanico`. Ver [el recorrido y sus pruebas](../docs/ordenes-trabajo.md).

No hay base local, usuarios de demostración ni alternativas de guardado en el navegador. Los módulos consultan y modifican datos exclusivamente mediante la API. Las fotos se envían al servidor y se consultan con autorización. El dashboard usa los totales de paginación del servidor, consulta las secciones en paralelo y distingue errores de respuestas vacías. Se actualiza automáticamente cuando se confirman cambios en órdenes, turnos, stock o cobros, al volver a la ventana y al cambiar el día del taller.

El porcentaje de IVA ya no se escribe a mano: se elige de `GET /api/aliquotas-iva`, que lee la tabla `octano.aliquota_iva` (0%, 10,5% y 21%). El mismo selector se usa en órdenes, presupuestos y comprobantes; si un registro histórico tuviera otro valor, se conserva como opción adicional sin permitir cargar uno nuevo.

El resumen financiero usa `GET /api/reportes/resumen`, habilitado en el proxy únicamente para lectura. Incluye `ingresosPorConcepto`, el desglose de lo efectivamente cobrado entre repuestos y trabajos (mano de obra con IVA prorrateado), que el dashboard compara con barras y porcentajes. Solo se solicita para administración; recepción ve la operación sin consultar reportes privados. El filtro de stock del dashboard abre `/inventario?stockBajo=1`; los repuestos sin existencias se muestran como “Sin stock” en rojo, sin un cero ni un badge, y los que están por debajo del mínimo como “1 en stock” con el mismo tamaño de letra. Las listas iniciales muestran hasta tres elementos por estado, con enlaces a los módulos completos. Pruebas: `npm test -- --runTestsByPath tests/unit/dashboard.test.js tests/unit/ordenProxy.test.js`.

Si la respuesta del resumen omite `ingresosPorConcepto` o lo devuelve nulo, el dashboard conserva los totales recibidos, muestra “Desglose no disponible” y oculta el comparativo, sin sustituir los importes ausentes por cero.

Con una cuenta real, Códigos QR está conectado a la API: genera lotes de 16 etiquetas, prepara el PDF, registra impresiones y permite vincular o desvincular vehículos. Desde Vehículos también se puede asignar o reemplazar un QR. La ficha `/qr/{codigo}` consulta datos públicos del servidor sin iniciar sesión y funciona entre dispositivos cuando `PUBLIC_FRONTEND_URL` está configurada con una dirección accesible. Recepción tiene acceso de consulta. Ver [el recorrido de QR y sus pruebas](../docs/codigos-qr.md).

El almacenamiento local se limita a preferencias de tema y vista; la sesión API utiliza `sessionStorage`. Los datos de prueba viven exclusivamente en `tests/`.

### Navegación y datos en memoria

Los apartados conservan sus listados, filtros y paginación al salir y volver durante la misma sesión. `navigationCache.ts` reutiliza durante 60 segundos las respuestas JSON de listados autenticados y catálogos, con un máximo de 100 respuestas. La clave incluye autorización, ruta y parámetros; consultas simultáneas equivalentes comparten una petición, con cancelación independiente por pantalla. Al vencer el minuto, la siguiente visita consulta la API mientras conserva los datos visibles; si falla, muestra el error y permite reintentar, sin sustituirlo por una respuesta de caché vencida.

Todas las escrituras de los módulos pasan por `apiRequest` e invalidan las respuestas antes y después de ejecutarse, incluso si fallan. Una lectura que termina después de una escritura se repite para no reutilizar datos anteriores. Login, cierre y vencimiento de sesión limpian filtros y resultados; los rechazos 401/403 también los limpian. No se conserva esta memoria en disco ni se comparte entre peticiones SSR. Health, identidad, consultas públicas, fotos y detalles (incluidos los usados para editar) siempre llegan al servidor. El dashboard conserva su recarga al recuperar el foco; F5 descarta toda la memoria. No se mantienen componentes ocultos, formularios ni URLs de fotos vivos entre apartados.

Pruebas: `npm test -- --runTestsByPath tests/unit/navigationCache.test.js tests/unit/navigationSsr.test.js tests/unit/navigationPerformance.test.js`. `npm run test:performance` monta las pantallas reales de Clientes y Vehículos veinte veces alternadas, compara con descartar la memoria entre visitas, y genera `frontend/tmp/navigation-performance.json`. Usa fixtures y una latencia simulada de 20 ms: mide peticiones, bytes JSON y mediana de renderizado/carga; no representa tiempos de Render, Neon ni una prueba de carga concurrente del servidor. En ese recorrido, las peticiones pasan de 30 a 3 (90% menos); los tiempos dependen del equipo. Las aserciones de rendimiento verifican peticiones y tráfico, evitando límites de tiempo frágiles.

## Diseño

Los buscadores de texto usan `useDebouncedValue` con 300 ms de espera; al borrar el texto se actualizan inmediatamente. El selector de cliente del presupuesto consulta `/api/clientes?q=...` mediante `useBusquedaTitulares`, con cancelación de consultas y manejo de errores. Personal aplica el debounce al filtro de la lista recibida de `/api/usuarios`, cuyo endpoint no admite búsqueda por texto. Pruebas: `tests/unit/presupuestoApi.test.js` y `tests/unit/personalBusqueda.test.js`.

En los formularios, Enter avanza al siguiente campo editable y en el último no envía los datos. Guardar requiere activar el botón correspondiente con clic o teclado. Se omiten campos ocultos, deshabilitados y de solo lectura; las áreas de texto conservan sus saltos de línea y el editor de repuestos conserva su manejo de Enter. Prueba: `npm test -- --runTestsByPath tests/unit/formKeyboard.test.js`.

Identidad original con plano del taller, ilustraciones vectoriales propias de vehículos, tipografía Manrope / DM Sans, tonos slate modernos y acentos azul tech royal. Tipografías de Google Fonts, con respaldo sans-serif local. Iconos Lucide. Microinteracciones CSS, modales nativos con foco contenido y Escape, estados de pulsación, soporte de movimiento reducido y adaptación móvil.
