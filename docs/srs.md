# Especificación de Requisitos de Software (SRS)

## Octano — Sistema de gestión de talleres mecánicos

| Campo | Valor |
| --- | --- |
| Versión | 2.0 |
| Fecha | 30/11/2026 |
| Autor | Rindlisbacher, Martín |
| Materia | Ingeniería en Sistemas de Información — 3.º año |
| Docente | De La Lama, Luciano |
| Estado | Vigente. Reemplaza la versión 1.0 basada en el PDF `PROYECTO_DESARROLLO_SOFTWARE.pdf`. |

### Control de cambios

| Versión | Cambios |
| --- | --- |
| 1.0 | Documento inicial: alcance operativo, fiscal y de mensajería; requisitos RF-01 a RF-11. |
| 2.0 | Se alinea el documento con el software implementado (Octano). Se incorporan autenticación, multi-taller, usuarios, mecánicos, stock, cobros, reportes y tablero. Se retiran la integración con WhatsApp y la facturación fiscal con ARCA. Se actualiza la arquitectura a Nuxt 4 + Spring Boot 4. Se reemplaza la matriz de trazabilidad y se agrega el anexo de cumplimiento de la versión anterior. |

---

## 1. Introducción

### 1.1 Propósito

Este documento define el alcance, los requisitos funcionales, los requisitos no funcionales, las interfaces externas, las restricciones técnicas y la trazabilidad de **Octano**, un sistema de gestión integral para talleres mecánicos.

El SRS describe el comportamiento esperado del software implementado y sirve como referencia para validar entregas, planificar correcciones y mantener la documentación alineada con el código.

### 1.2 Alcance

Octano es una aplicación web multi-taller que automatiza el flujo operativo, técnico y administrativo de un taller mecánico:

- Alta de talleres y cuentas de acceso.
- Gestión de clientes, vehículos y titularidad.
- Agenda de turnos y control de disponibilidad.
- Recepción del vehículo con peritaje fotográfico.
- Catálogo de repuestos, stock, movimientos y compatibilidad por vehículo.
- Presupuestos y conversión a órdenes de trabajo.
- Órdenes de trabajo con planificación, tareas, materiales, fotos, diagnóstico y cierre.
- Registro de mantenimientos y próximos service/distribución.
- Comprobantes internos y cobros parciales, sin validez fiscal.
- Códigos QR y ficha pública del vehículo.
- Tablero operativo y reportes administrativos.

El sistema no emite comprobantes fiscales, no se conecta con organismos de recaudación, no envía mensajes automáticos y no procesa pagos electrónicos.

### 1.3 Definiciones y acrónimos

| Término | Definición |
| --- | --- |
| **Octano** | Nombre del sistema de gestión de talleres mecánicos. |
| **Taller** | Organización cliente del sistema. Es la unidad de aislamiento de datos. |
| **Dueño** | Administrador fundador del taller. Se representa con la marca `dueno` sobre una cuenta ADMIN. |
| **ADMIN** | Rol con control total del taller: usuarios, personal, inventario, configuración, operación comercial y reportes. |
| **MECANICO** | Rol técnico: solo accede a las órdenes que tiene asignadas. |
| **OT** | Orden de trabajo. Documento operativo con diagnóstico, tareas, repuestos, fotos, responsables y cierre. |
| **Compatibilidad** | Asociación entre un repuesto y un modelo o versión de vehículo. Si un repuesto no tiene compatibilidades, se considera de uso general. |
| **Stock** | Existencia disponible de un repuesto, expresada con hasta tres decimales. |
| **Movimiento de stock** | Registro inmutable de entrada, salida o ajuste de existencias. |
| **Presupuesto** | Cotización de mano de obra y repuestos para un cliente y vehículo. |
| **Comprobante interno** | Documento comercial con presentación de factura A, B o C, numeración propia del taller y leyenda de documento sin validez fiscal. |
| **Cobro** | Pago total o parcial registrado sobre un comprobante. |
| **QR** | Código bidimensional que enlaza a la ficha pública de un vehículo. |
| **Ficha pública** | Vista sin autenticación con el último service y la última distribución del vehículo. |
| **JWT** | Token de acceso firmado que identifica al usuario y su taller. |
| **Flyway** | Herramienta de migraciones versionadas de la base de datos. |

### 1.4 Fuera de alcance

Quedan explícitamente fuera del alcance de esta versión:

- Facturación electrónica, autorización fiscal, CAE real, certificados tributarios y cualquier integración con ARCA u otro organismo fiscal.
- Notificaciones automáticas por WhatsApp, SMS, correo o cualquier servicio de mensajería.
- Pasarelas de pago, terminales point-of-sale, débitos automáticos o conciliación bancaria.
- Gestión de compras a proveedores, órdenes de compra y cuentas por pagar.
- Liquidación de sueldos, comisiones de mecánicos y administración de haberes.
- Aplicación móvil nativa. La interfaz es web y responsive.
- Integración con catálogos externos de vehículos o repuestos (por ejemplo, FRAM).
- Almacenamiento externo de imágenes. Las fotos se guardan en PostgreSQL.
- Multi-sucursal dentro de un mismo taller y facturación entre talleres.
- Historial público completo del vehículo y datos de otros talleres intervinientes.
- Estados contables formales, balance o libros IVA.

---

## 2. Descripción general

### 2.1 Perspectiva del sistema

Octano es una aplicación cliente-servidor:

```text
Navegador (Nuxt 4 / Vue 3)
        │  HTTPS + JSON
        ▼
API REST (Spring Boot / Java 27)
        │  JDBC + SQL explícito
        ▼
PostgreSQL (Flyway)
```

- El frontend consume la API mediante `/api/...` y un proxy interno de Nuxt.
- El backend aplica autenticación JWT, autorización por roles y aislamiento por taller.
- La base de datos mantiene la integridad referencial, las restricciones de stock y las unicidades.
- La ficha pública del QR se renderiza con SSR y consulta un endpoint público sin JWT.
- No existen integraciones externas activas de mensajería, fiscalización o pagos.

### 2.2 Usuarios y roles

| Rol | Alcance |
| --- | --- |
| **Dueño / ADMIN** | Control total del taller. Gestiona usuarios, mecánicos, configuración, clientes, vehículos, turnos, inventario, presupuestos, órdenes, comprobantes, cobros, QR y reportes. Es el único que puede dar de baja cuentas y mecánicos; no puede desactivarse a sí mismo ni dejar al taller sin administradores activos. |
| **ADMIN no dueño** | Mismas operaciones que el dueño, salvo dar de baja al personal y las protecciones propias de la cuenta fundadora. |
| **MECANICO** | Consulta e inicia sus órdenes asignadas, registra diagnóstico, kilometraje, observaciones, tareas y fotos; agrega repuestos de catálogo y finaliza. No crea conceptos manuales, no cambia precios, no elimina materiales, no cancela órdenes ni administra QR. |
| **Usuario público** | Consulta la ficha de un vehículo escaneando un QR, sin iniciar sesión. Solo ve datos técnicos no sensibles. |

Matriz resumida de permisos:

| Operación | ADMIN | MECANICO |
| --- | --- | --- |
| Configuración del taller | Escritura | — |
| Usuarios y roles | Escritura | — |
| Mecánicos | Escritura | — |
| Clientes y vehículos | Escritura | — |
| Turnos | Escritura | — |
| Autorizar superposición | Sí | No |
| Repuestos y stock | Escritura | Lectura |
| Presupuestos | Escritura | — |
| Órdenes de trabajo | Escritura | Solo propias y limitado |
| Comprobantes y cobros | Escritura | — |
| QR | Escritura | — |
| Reportes | Lectura | — |
| Ficha pública QR | Público | Público |

### 2.3 Suposiciones y dependencias

- El taller dispone de conexión a internet y un navegador web actualizado.
- PostgreSQL está disponible y migrado con Flyway.
- El backend se ejecuta con un JDK 27 y el frontend con Node.js compatible con Nuxt 4.
- Las credenciales, la clave JWT y la URL pública del frontend se configuran por variables de entorno o archivo local excluido de Git.
- Para imprimir QR utilizables desde un teléfono, `PUBLIC_FRONTEND_URL` debe apuntar a una dirección accesible desde la red o Internet.
- Las fotos se cargan desde el navegador; en dispositivos móviles el selector de archivos puede abrir la cámara, pero no se utiliza una API de captura en tiempo real.
- No se presupone una capacidad fija de talleres, bahías o mecánicos. Las superposiciones de turnos se autorizan manualmente.

### 2.4 Restricciones generales

- La aplicación es web y responsive; no se entrega una aplicación nativa.
- El idioma de la interfaz es español de Argentina.
- Las fechas y horas de negocio se interpretan en `America/Argentina/Buenos_Aires`.
- Los importes se calculan en el servidor con `BigDecimal` y redondeo `HALF_UP` a dos decimales.
- Las cantidades admiten hasta tres decimales.
- Ningún total enviado por el navegador se toma como válido: el servidor recalcula.
- Toda operación privada requiere `Authorization: Bearer <token>`.
- El taller se obtiene siempre de la sesión; nunca de un `tallerId` enviado por el cliente.

---

## 3. Requisitos funcionales

### 3.1 Acceso y organización

#### RF-01. Alta de taller y administrador fundador

- El sistema debe permitir crear un taller y su primer administrador en una sola operación transaccional, sin token previo.
- El alta debe solicitar los datos mínimos del taller (nombre, calle, altura y teléfono), el correo y la contraseña del administrador.
- El administrador creado debe quedar marcado como dueño del taller y con rol ADMIN.
- No deben existir usuarios, claves ni talleres predeterminados.
- No debe ser posible crear un taller sin administrador.
- Los datos fiscales del taller (CUIT, ingresos brutos, inicio de actividades y condición de IVA) deben poder completarse después del alta.
- La respuesta debe devolver la sesión iniciada y la ubicación del taller creado.

#### RF-02. Autenticación, sesión y contraseña

- El sistema debe permitir iniciar sesión con correo y contraseña.
- La contraseña debe almacenarse con hash BCrypt; nunca en texto plano.
- El token de acceso debe ser JWT, durar 30 minutos y validarse en cada petición privada.
- El sistema debe permitir cerrar sesión revocando todos los tokens del usuario, incluidos los de otros dispositivos.
- El sistema debe permitir cambiar la contraseña indicando la actual y la nueva; el cambio debe revocar los tokens anteriores y devolver uno nuevo.
- La contraseña debe tener entre 12 y 72 caracteres y no superar 72 bytes UTF-8.
- El correo debe normalizarse a minúsculas y ser único.
- Una cuenta desactivada, un token vencido, alterado o revocado debe ser rechazado.

#### RF-03. Usuarios, roles y protección del dueño

- ADMIN debe poder listar, consultar, crear y activar cuentas del propio taller.
- Los roles disponibles son ADMIN y MECANICO.
- Una cuenta MECANICO debe vincularse a un mecánico activo del mismo taller.
- ADMIN no se vincula a un mecánico.
- Solo el dueño puede desactivar cuentas del personal. Un ADMIN no dueño no puede darse de baja a sí mismo ni a otro ADMIN o MECANICO.
- No debe ser posible desactivar al último administrador activo del taller.
- La cuenta marcada como dueño no debe poder desactivarse desde la gestión de usuarios.
- Las cuentas de personal no se eliminan: solo se desactivan y conservan su historial de auditoría.
- Desactivar una cuenta debe revocar sus tokens de forma inmediata.
- Las consultas y bajas deben limitarse al taller de la sesión.
- Las respuestas nunca deben incluir hashes de contraseña.

#### RF-04. Gestión de mecánicos

- ADMIN debe poder crear, consultar, editar y activar mecánicos del propio taller. Solo el dueño puede desactivarlos.
- Son obligatorios nombre, apellido, teléfono y fecha de inicio; calle y CUIT/CUIL son opcionales.
- La fecha de inicio no puede ser futura.
- El CUIT/CUIL debe normalizarse y validarse con dígito verificador.
- La baja es lógica: no se elimina el registro ni su historial.
- Desactivar un mecánico debe desactivar su cuenta vinculada y revocar sus tokens en la misma transacción.
- Reactivar un mecánico no debe reactivar automáticamente su cuenta.
- Crear un mecánico no debe crear una cuenta de acceso.

### 3.2 Clientes y vehículos

#### RF-05. Gestión de clientes

- El sistema debe permitir registrar, consultar, editar, buscar y dar de baja lógica a clientes del taller.
- Son obligatorios nombre o razón social, documento, teléfono y condición de IVA.
- El documento puede ser DNI de 7 u 8 dígitos o CUIT/CUIL de 11 dígitos con dígito verificador válido.
- El documento debe ser único por taller, incluso después de una baja.
- El correo, la calle y la altura son opcionales.
- El correo debe normalizarse a minúsculas.
- La búsqueda debe aceptar nombre, documento o correo, con paginación y filtro de estado.
- La baja no debe borrar datos ni liberar el documento; el cliente debe poder reactivarse.
- Cada alta, edición o cambio de estado debe registrar usuario y fecha de modificación obtenidos de la sesión.

#### RF-06. Catálogo de vehículos

- El sistema debe ofrecer un catálogo de marcas, modelos y versiones de vehículos.
- El catálogo es común a todos los talleres y de solo lectura para los talleres.
- No debe permitir altas, ediciones ni bajas desde la API de taller.
- La marca debe obtenerse del modelo; no debe almacenarse una marca contradictoria en el vehículo.
- La versión debe pertenecer al modelo seleccionado.
- No debe existir integración automática con catálogos externos.

#### RF-07. Gestión de vehículos y titularidad

- El sistema debe permitir registrar, consultar, editar, buscar y dar de baja lógica a vehículos del taller.
- Son obligatorios el cliente titular, el modelo, la patente y el año; la versión y el kilometraje son opcionales.
- La patente debe aceptar los formatos argentinos `ABC-123` y `AB-123-CD`, normalizando minúsculas, espacios y guiones.
- La patente debe ser única por taller, incluso después de una baja.
- El año debe admitir desde 1900 hasta el año siguiente al actual.
- El kilometraje, si se informa, debe ser entero entre 0 y 9.999.999; si se omite, se registra como desconocido (`NULL`), distinto de cero.
- El alta debe registrar al primer titular en un historial de titularidad.
- Cambiar el titular debe registrar el cambio en el historial, sin duplicar al mismo titular.
- Un vehículo inactivo no debe poder transferirse; debe reactivarse primero.
- La baja debe conservar el vehículo, su historial y su QR si ya tenía uno.
- Las respuestas deben incluir marca, modelo, versión y nombre del cliente para evitar resoluciones en el frontend.

### 3.3 Agenda y recepción

#### RF-08. Turnos y disponibilidad

- El sistema debe permitir agendar, consultar, confirmar, reprogramar, cancelar y registrar la ausencia de turnos del taller.
- La agenda debe ofrecer vistas de día y semana, con navegación por fecha.
- El turno debe incluir cliente, vehículo, fecha, hora de inicio, hora de fin y motivo de visita.
- Inicio y fin deben pertenecer al mismo día; el fin debe superar al inicio; ambos se ingresan sin segundos.
- El inicio debe ser futuro en hora de Argentina.
- El sistema debe detectar superposiciones entre turnos activos.
- Solo ADMIN puede autorizar una superposición.
- El mismo vehículo no debe tener dos turnos activos el mismo día, aunque se autorice una superposición entre vehículos distintos.
- La consulta de disponibilidad debe ser informativa; el guardado debe volver a validar dentro de una transacción con bloqueo por taller.
- Los estados del turno son PROGRAMADO, CONFIRMADO, EN_TALLER, CANCELADO y NO_ASISTIO.
- El ingreso al taller debe requerir una acción explícita; no debe ocurrir por el paso del tiempo.
- NO_ASISTIO solo debe admitirse después del fin estimado.
- Turnos cancelados o ausentes no deben editarse ni reactivarse.
- Un turno debe generar una orden de trabajo en estado PENDIENTE_INGRESO.
- Reprogramar debe actualizar los datos vinculados mientras la orden siga pendiente.
- Cancelar o marcar NO_ASISTIO debe cancelar la orden pendiente asociada.
- El turno debe poder vincular un presupuesto del mismo cliente y vehículo.
- Los turnos no deben administrar horarios de apertura, feriados ni recursos físicos.

#### RF-09. Recepción y peritaje fotográfico

- El sistema debe permitir registrar el ingreso de un vehículo desde un turno o desde una orden.
- El ingreso debe cambiar el turno a EN_TALLER y la orden a EN_ESPERA.
- El sistema debe permitir adjuntar fotos del estado del vehículo a la orden de trabajo.
- Cada foto debe tener un sector: Tablero/kilometraje, Frente, Trasera, Lateral izquierdo, Lateral derecho, Detalle mecánico o Bajo chasis/motor.
- Se deben admitir hasta 8 fotos por orden.
- Cada foto debe ser JPEG o PNG, de hasta 1 MiB y 16 megapíxeles.
- El servidor debe verificar el contenido real de la imagen, no solo la extensión o el tipo MIME declarado.
- Las fotos deben descargarse con autenticación, sin caché pública.
- El frontend debe mostrar una vista previa y liberar las URLs de blob al cerrar el detalle.
- Las fotos deben poder quitarse mientras la orden esté en espera o en proceso.
- Las fotos no deben ser accesibles desde la ficha pública.
- Las fotos se almacenan en PostgreSQL; no se requiere almacenamiento externo.

### 3.4 Inventario

#### RF-10. Catálogo de repuestos

- ADMIN debe poder crear, consultar, editar y activar/desactivar repuestos del taller.
- ADMIN y MECANICO deben poder consultar repuestos y saldos.
- Son obligatorios código OEM, descripción, marca, precio de costo, margen y stock mínimo.
- El precio público debe calcularse como costo × (1 + margen / 100), redondeado a dos decimales con HALF_UP.
- El código OEM debe normalizarse a mayúsculas y ser único por taller, incluso si el repuesto está inactivo.
- Las existencias y cantidades deben admitir hasta tres decimales; los importes y el margen, hasta dos.
- El alta debe comenzar con stock cero; el saldo inicial debe registrarse como movimiento.
- Un repuesto inactivo debe conservar saldo e historial y no admitir movimientos hasta reactivarse.
- La baja es lógica; no debe existir borrado físico mediante la API.
- No se gestionan compras a proveedores ni comisiones de mecánicos.

#### RF-11. Stock y movimientos

- El sistema debe registrar movimientos de ENTRADA, SALIDA y AJUSTE.
- ENTRADA debe sumar una cantidad mayor que cero.
- SALIDA debe restar una cantidad mayor que cero y rechazar saldo insuficiente.
- AJUSTE debe indicar el saldo final contado, admitir cero y registrar la diferencia.
- Cada movimiento debe guardar cantidad, variación, saldo anterior, saldo posterior, motivo, usuario y fecha.
- El historial de movimientos no debe editarse ni borrarse mediante la API; una corrección requiere otro movimiento.
- La inserción del movimiento y la actualización del saldo deben compartir transacción y bloqueo de fila.
- PostgreSQL debe impedir stock negativo y verificar que el saldo posterior coincida con la variación.
- El sistema debe mostrar alertas cuando el stock sea menor o igual al mínimo, incluido stock cero.
- El tablero y los reportes deben exponer las alertas de stock.

#### RF-12. Compatibilidad de repuestos

- El sistema debe permitir asociar un repuesto con uno o más modelos de vehículo.
- La compatibilidad puede indicar una versión específica o todo el modelo.
- Si la versión se informa, debe pertenecer al modelo.
- Si un repuesto no tiene compatibilidades, debe considerarse de uso general.
- El filtrado por vehículo debe incluir repuestos de uso general, del modelo sin restricción de versión y de la versión exacta.
- Si el vehículo no tiene versión, no deben ofrecerse repuestos restringidos a una versión específica.
- Los repuestos inactivos no deben poder agregarse ni consumirse.
- La API debe volver a validar la compatibilidad al guardar una orden, presupuesto o comprobante.
- La compatibilidad no contempla rangos de años: se resuelve por modelo y versión.

### 3.5 Comercial y taller

#### RF-13. Presupuestos

- ADMIN debe poder crear, consultar, editar, aceptar, rechazar y anular presupuestos del taller.
- El alta debe requerir cliente, vehículo, descripción del trabajo, mano de obra, tipos de trabajo y una lista de ítems que puede estar vacía.
- Los tipos de trabajo son SERVICE, DISTRIBUCION y OTRO; se puede seleccionar más de uno.
- Cada ítem debe contener repuesto opcional, descripción, cantidad y precio unitario.
- Si referencia un repuesto activo, deben copiarse descripción y código del catálogo; el precio debe ser el público salvo precio negociado explícito.
- Un ítem manual requiere descripción y precio y no afecta stock.
- No debe admitirse repetir un repuesto de catálogo en el mismo presupuesto; se aumenta la cantidad del renglón existente.
- Se admiten hasta 200 renglones.
- El servidor debe calcular subtotal por renglón, total de repuestos, subtotal, IVA y total con BigDecimal y HALF_UP.
- El porcentaje de IVA debe ser configurable entre 0 y 100 y tomar 21 por defecto.
- Los estados son PENDIENTE, ACEPTADO, RECHAZADO y ANULADO.
- Un presupuesto aceptado o rechazado puede pasar a ANULADO; los estados finales no se reabren.
- Un presupuesto vinculado a un turno activo no debe editarse mientras siga agendado.
- Un presupuesto admite como máximo una orden no cancelada.
- Crear o aceptar un presupuesto no debe reservar ni descontar stock.
- Los precios y descripciones deben conservarse como copia histórica.
- La conversión a orden de trabajo debe crear la OT vinculada y aceptar el presupuesto en la misma transacción.
- Rechazar o anular debe cancelar los turnos y órdenes pendientes asociados, sin afectar trabajos ya ingresados o finalizados.

#### RF-14. Órdenes de trabajo: creación y planificación

- ADMIN debe poder crear y editar la planificación de órdenes del taller.
- Una orden puede originarse en un turno o crearse directamente sin turno.
- Los estados son PENDIENTE_INGRESO, EN_ESPERA, EN_PROCESO, FINALIZADO y CANCELADO.
- Una orden sin turno debe crearse en EN_ESPERA para un vehículo y titular activos.
- La creación directa debe requerir mecánico, descripción, tipos de trabajo, mano de obra y porcentaje de IVA.
- El cliente debe obtenerse del vehículo; no debe aceptarse un cliente arbitrario en el cuerpo.
- La orden debe permitir asignar un mecánico activo antes del inicio.
- La orden debe permitir registrar tareas, diagnóstico, kilometraje, observaciones y fotos.
- La orden debe admitir repuestos de inventario y conceptos manuales.
- Los conceptos manuales requieren descripción y precio y no afectan stock.
- La planificación solo debe modificarse antes de iniciar la orden.
- El vehículo y el presupuesto quedan vinculados desde la emisión; para corregirlos debe cancelarse y crearse otra orden.
- Se debe validar la disponibilidad de todos los materiales, incluidos los del presupuesto vinculado.
- Validar disponibilidad no debe reservar ni descontar unidades.
- Un presupuesto solo puede vincularse a una orden no cancelada.
- Los precios históricos deben conservarse aunque cambie el catálogo.
- Se admiten hasta 200 tareas y 200 renglones por orden.

#### RF-15. Órdenes de trabajo: ejecución, consumo y cierre

- MECANICO solo debe poder listar y consultar sus órdenes asignadas.
- MECANICO debe poder iniciar el trabajo, registrar diagnóstico, kilometraje y observaciones, completar tareas, cargar/quitar fotos y finalizar.
- MECANICO debe poder agregar repuestos de catálogo a su precio vigente, pero no crear conceptos manuales, cambiar precios, reasignarse órdenes, eliminar materiales ni cancelar.
- El inicio debe comprobar y descontar todos los materiales en una sola transacción.
- Si falta stock de un material, no debe iniciarse la orden ni descontarse ningún material.
- El inicio repetido no debe volver a consumir materiales.
- Agregar materiales durante el trabajo debe descontar stock en esa operación.
- Aumentar la cantidad de un repuesto ya consumido debe registrar una SALIDA por la diferencia; reducir debe registrar una ENTRADA.
- Quitar un renglón consumido debe devolver el material y borrar el renglón en la misma transacción.
- Cancelar una orden iniciada debe conservar el consumo; la devolución debe ser explícita antes de cancelar.
- La finalización debe exigir kilometraje entero entre 0 y 9.999.999, igual o mayor al kilometraje actual del vehículo.
- Si el kilometraje actual es desconocido, debe admitirse cualquier entero del rango, incluido cero.
- La comparación de kilometraje debe repetirse dentro de la transacción contra el vehículo bloqueado.
- Si la orden incluye SERVICE, debe exigirse aceite y permitir filtros ACEITE, AIRE, HABITACULO y COMBUSTIBLE.
- Si la orden incluye DISTRIBUCION, debe permitir marcar componentes reemplazados: correa dentada, tensores, rodamiento, agua destilada, refrigerante y correa poli V.
- El cierre debe actualizar el kilometraje y la auditoría del vehículo en la misma transacción.
- El turno vinculado debe pasar a FINALIZADO y liberar su disponibilidad.
- No se debe reabrir una orden finalizada o cancelada.
- El historial de mantenimiento debe obtenerse de las órdenes FINALIZADO, sin crear una ficha duplicada.
- Las tareas determinan un progreso informativo; no es obligatorio completarlas todas para cerrar.

#### RF-16. Próximos mantenimientos

- Al cerrar una orden con SERVICE, el mecánico debe indicar en cuántos kilómetros corresponde repetir el service.
- Al cerrar una orden con DISTRIBUCION, debe indicar en cuántos kilómetros corresponde repetir la distribución.
- Si la orden incluye ambos tipos, deben exigirse ambos intervalos.
- Los intervalos deben ser enteros mayores que cero y la suma con el kilometraje de cierre no debe superar 9.999.999 km.
- El servidor debe calcular y guardar el próximo kilometraje de service y de distribución.
- Los valores deben mostrarse en el detalle de la orden y en la ficha pública.
- Los valores no deben cambiar cuando aumente el kilometraje del vehículo.
- Las órdenes históricas sin intervalos deben conservar valores nulos y mostrar "Sin registrar", sin inventar recomendaciones.

### 3.6 Documentos y cobros

#### RF-17. Comprobantes internos

- ADMIN debe poder crear comprobantes manuales o a partir de una orden finalizada.
- El comprobante debe comenzar como BORRADOR y ser editable mientras permanezca en ese estado.
- Un comprobante debe poder prepararse con vehículo, concepto, materiales y mano de obra.
- El cliente debe obtenerse del vehículo y ambos deben estar activos.
- Desde una orden finalizada deben copiarse sus datos e importes, conservando el cliente que solicitó el trabajo aunque el vehículo haya cambiado de titular.
- Cada orden debe admitir como máximo un comprobante, incluso en borrador.
- No debe admitirse total cero.
- El servidor debe calcular subtotal, IVA y total con BigDecimal y HALF_UP, sin confiar en totales del navegador.
- Al emitir, se debe asignar tipo A, B o C según las condiciones de IVA del taller y del receptor, y una numeración interna por taller.
- El comprobante debe guardar copias históricas del emisor, receptor y vehículo.
- Una vez emitido, no debe editarse; los cambios posteriores en taller, cliente o catálogo no deben modificarlo.
- Los estados de respuesta son BORRADOR, EMITIDO, PAGADO_PARCIAL y COBRADO.
- La base debe guardar BORRADOR/EMITIDO; los estados de cobro se derivan del historial de pagos.
- Emitir nuevamente debe conservar el número.
- El documento debe identificarse como comprobante interno sin validez fiscal.
- El comprobante puede mostrar un código de autorización simulado, sin consulta a ningún organismo.
- No debe emitirse CAE real ni consultarse ningún organismo fiscal.
- No debe descontar stock: el consumo corresponde a Órdenes.
- No se admiten notas de crédito, notas de débito, anulaciones ni devoluciones en esta versión.
- Se admiten hasta 200 renglones.
- El PDF debe incluir la leyenda de documento sin validez fiscal y marca de agua BORRADOR cuando corresponda.

#### RF-18. Cobros y saldos

- ADMIN debe poder registrar cobros totales o parciales sobre un comprobante.
- Cada cobro debe guardar importe, fecha y hora del servidor, medio de pago, observaciones y usuario.
- Los medios de pago son EFECTIVO, TRANSFERENCIA, TARJETA_DEBITO, TARJETA_CREDITO y MERCADO_PAGO.
- El importe debe ser mayor que cero y admitir hasta dos decimales.
- Si se omite el importe, debe cobrarse el saldo pendiente completo.
- El servidor debe rechazar un importe mayor al saldo.
- Un comprobante debe admitir varios cobros mientras quede saldo.
- La API debe exponer importe pagado y saldo en resúmenes y en el detalle.
- Un nuevo cobro sobre un comprobante totalmente cobrado debe rechazarse sin modificar los cobros existentes.
- La emisión y el cobro desde un borrador deben poder resolverse en una sola transacción.
- No debe haber edición ni borrado de cobros.
- Los bloqueos por taller y por comprobante deben evitar números duplicados y cobros simultáneos que excedan el total.
- El medio de pago registra lo recibido; no inicia transferencias ni cargos a tarjetas.

### 3.7 Códigos QR y ficha pública

#### RF-19. Gestión de códigos QR

- ADMIN debe poder generar lotes de exactamente 16 códigos disponibles y sin vehículo asignado.
- Cada código debe ser aleatorio con prefijo `OCT-` y 32 caracteres hexadecimales.
- Los códigos deben normalizarse a mayúsculas al consultarlos o asignarlos.
- Un código asignado no debe poder asignarse nuevamente, ni siquiera al mismo vehículo.
- Cada vehículo debe tener como máximo un QR.
- Al asignar un QR nuevo, el anterior debe quedar inutilizado y perder su fecha de asignación, conservando la impresión previa.
- Desvincular debe inutilizar la etiqueta definitivamente, sin borrar el código ni la marca de impresión.
- La hoja de impresión debe requerir exactamente 16 códigos distintos sin imprimir.
- Preparar la hoja no debe marcar los códigos como impresos; debe existir una operación explícita posterior a la impresión.
- Un código marcado como impreso no debe poder incluirse nuevamente en una plantilla.
- Los estados Disponible, Asignado e Inutilizado deben derivarse del vínculo y de la fecha de baja.
- La asignación debe requerir un vehículo activo del mismo taller.
- ADMIN debe poder generar, descargar, registrar impresiones, vincular, reemplazar, desvincular y consultar etiquetas.
- MECANICO no debe administrar etiquetas.
- La URL pública debe obtenerse de configuración, no del encabezado Host.
- La imagen PNG debe generarse localmente con ZXing.

#### RF-20. Ficha pública por QR

- El sistema debe permitir consultar una ficha pública sin autenticación mediante `GET /api/publico/qr/{codigo}`.
- La ficha debe devolver código, estado, nombre del taller, vehículo y el último service y la última distribución.
- El vehículo debe incluir patente, marca, modelo, versión, año y último kilometraje registrado.
- Cada mantenimiento debe incluir fecha de cierre, kilometraje, próximo kilometraje, aceite y filtros para service, y componentes reemplazados para distribución.
- Los mantenimientos deben provenir exclusivamente de órdenes FINALIZADO, ordenadas por fecha real de cierre.
- No deben publicarse descripción de planificación, indicaciones internas, diagnóstico, fotos, datos del cliente, teléfonos, documentos, cuentas, IDs internos, precios ni observaciones del cierre.
- No deben inventarse aceite, filtros, componentes ni intervalos cuando falten datos.
- Un QR libre debe mostrar "pendiente de asignación".
- Un QR inexistente debe devolver 404.
- Un QR asignado debe permitir consultar la ficha sin iniciar sesión.
- La respuesta debe servirse con `Cache-Control: no-store`.
- La ruta pública debe funcionar con SSR y sin JavaScript.
- No se debe exponer el historial completo ni talleres intervinientes de otras organizaciones.

### 3.8 Tablero y reportes

#### RF-21. Tablero operativo

- El sistema debe mostrar un tablero con órdenes en espera y en proceso, turnos del día y repuestos con stock bajo.
- El tablero debe permitir abrir el listado filtrado correspondiente.
- Las órdenes por ingresar deben contarse por separado.
- ADMIN debe ver además los cobros del mes y los saldos pendientes de cobro.
- Los datos deben provenir exclusivamente de la API; no debe existir una base de demostración local.
- Debe mostrar estados de carga, error con reintento y resultados vacíos.
- Las respuestas obsoletas deben descartarse al cambiar de sesión o de fecha.

#### RF-22. Reportes administrativos

- Solo ADMIN debe poder consultar los reportes del taller.
- Los reportes deben incluir resumen operativo, ingresos, trabajos, repuestos y stock actual.
- El resumen debe informar vehículos en taller, órdenes por estado, órdenes finalizadas sin comprobante, turnos del día, comprobantes por cobrar y alertas de stock.
- Los ingresos deben calcularse sobre cobros reales, no sobre presupuestos, borradores ni fechas de finalización.
- La serie diaria debe incluir días sin cobros con cero.
- El desglose por medio de pago solo debe incluir medios con movimientos.
- Los trabajos deben informar órdenes creadas por estado actual, finalizadas por tipo y por mecánico, y horas transcurridas.
- Los repuestos deben informarse desde el historial de movimientos de stock, no desde los renglones editables de las órdenes.
- El stock actual debe incluir repuestos activos, incluso sin movimientos.
- Los reportes deben aceptar `desde` y `hasta` en formato `yyyy-MM-dd`, ambos inclusive, con un rango máximo de 366 días.
- Sin `hasta` debe tomarse hoy en Argentina; sin `desde`, el primer día del mes de `hasta`.
- Fechas inválidas, invertidas o rangos mayores deben devolver 400.
- Los reportes deben leerse en transacciones de solo lectura para evitar totales inconsistentes.
- MECANICO debe recibir 403; sin sesión, 401.
- Los reportes no deben modificar datos ni registrar un último editor.

### 3.9 Requisitos transversales

#### RF-23. Aislamiento por taller y auditoría

- Toda operación privada debe tomar el taller de la sesión JWT.
- No debe confiarse en un `tallerId`, rol o mecánico enviado por el cliente para autorizar una operación.
- Un recurso de otro taller o de otro mecánico no debe revelarse; debe devolver 404.
- Cada alta, edición, cambio de estado y operación relevante debe registrar usuario y fecha.
- El usuario debe provenir de la sesión, no del cuerpo de la petición.
- Las bajas deben ser lógicas y conservar el historial.
- Las operaciones relacionadas deben confirmarse juntas: consumo y stock, cierre y kilometraje, estados de turno y orden, emisión y cobro.

#### RF-24. Búsqueda y paginación

- Las búsquedas deben ignorar mayúsculas, acentos y separadores.
- Deben admitir palabras en distinto orden y en distintos campos.
- Los listados operativos (clientes, vehículos, repuestos, turnos, presupuestos, órdenes, comprobantes, cobros, QR y reportes) deben ser paginados, con página desde 0 y tamaño entre 1 y 100; por defecto 20.
- Las respuestas paginadas deben incluir contenido, página, tamaño, total de elementos y total de páginas.
- El listado y su conteo deben usar los mismos filtros.
- Las respuestas obsoletas de búsquedas anteriores deben descartarse.
- Los filtros de fecha deben interpretarse en Argentina.

#### RF-25. Salud y límites de solicitudes

- `GET /api/health` debe ser público, devolver `{"status":"UP"}` y `Cache-Control: no-store`.
- El health no debe consultar PostgreSQL ni garantizar la disponibilidad de las operaciones de negocio.
- El sistema debe aplicar límites por IP: 300 solicitudes por minuto global, 10 por minuto para autenticación y 60 por minuto para la ficha QR pública.
- Al superar un límite debe devolver 429 con `ProblemDetail`, `Retry-After` y cabeceras `X-RateLimit-*`.
- Solo debe confiarse en `X-Forwarded-For` cuando la petición provenga de un proxy confiable configurado.
- El estado del límite es local a cada instancia y se reinicia al reiniciar el servidor.

---

## 4. Requisitos no funcionales

### RNF-01. Rendimiento

- Las consultas de stock, compatibilidades y clientes deben responder en menos de 0,5 segundos en condiciones normales.
- Los listados deben estar paginados y usar índices adecuados.
- El sistema debe evitar consultas N+1 y cargas completas de catálogos innecesarios.
- **Estado de verificación:** no existe una prueba de carga formal que demuestre el objetivo. Debe medirse antes de afirmar su cumplimiento.

### RNF-02. Disponibilidad

- El sistema debe aspirar a una disponibilidad mensual del 99,5 %.
- La disponibilidad debe medirse con un monitor externo sobre `/api/health`.
- **Estado de verificación:** no hay SLA, despliegue de producción ni monitoreo continuo configurado en el repositorio. No puede afirmarse su cumplimiento.

### RNF-03. Seguridad

- Las contraseñas deben almacenarse con BCrypt.
- La autenticación debe usar JWT firmados y con vencimiento.
- La autorización debe aplicarse por rol y por taller.
- Las consultas SQL deben ser parametrizadas.
- Las subidas de archivos deben validar contenido real, tamaño y tipo.
- Las claves, contraseñas, tokens y archivos de credenciales no deben versionarse ni imprimirse.
- Las credenciales deben configurarse por variables de entorno o archivo local excluido de Git.
- En producción debe utilizarse HTTPS.
- Debe aplicarse límite de solicitudes por IP.
- No se almacenan certificados fiscales ni claves privadas tributarias porque la facturación fiscal está fuera de alcance.
- **Estado de verificación:** implementado en backend; la terminación TLS y el despliegue seguro dependen de la infraestructura y no están definidos en el repositorio.

### RNF-04. Usabilidad y accesibilidad

- La interfaz debe ser responsive y utilizable en escritorio, tablet y teléfono.
- Los formularios deben tener etiquetas accesibles y funcionar por teclado.
- Debe mostrarse estado de carga, error accionable y resultado vacío.
- Los envíos duplicados deben bloquearse.
- Los datos de un formulario deben conservarse ante un error.
- Las animaciones deben respetar `prefers-reduced-motion`.
- **Estado de verificación:** hay implementación y pruebas parciales; no hay una auditoría formal de accesibilidad ni pruebas con usuarios.

### RNF-05. Compatibilidad

- El frontend debe funcionar en las versiones actuales de Chrome, Edge, Firefox y Safari.
- La ficha pública debe poder abrirse desde un teléfono con cámara y lector de QR.
- No se requiere compatibilidad con Internet Explorer.
- El backend debe ejecutarse con JDK 27 y PostgreSQL compatible con las migraciones.

### RNF-06. Integridad y consistencia

- Los importes deben calcularse en el servidor con `BigDecimal` y `HALF_UP`.
- Las operaciones que afectan stock, estados o numeración deben ser transaccionales.
- Las restricciones de base y los bloqueos deben complementar las validaciones del servicio.
- Los precios y datos históricos deben conservarse como copias.
- No debe simularse localmente una escritura que el servidor rechazó.
- Los estados derivados no deben almacenarse como booleanos contradictorios.

### RNF-07. Privacidad

- La ficha pública no debe exponer datos personales, documentos, teléfonos, precios, fotos, diagnósticos ni observaciones internas.
- Las fotos de órdenes deben requerir autenticación.
- Los datos de un taller no deben ser visibles para otro.
- La ficha pública debe servirse sin caché para permitir desvincular un QR.

### RNF-08. Mantenibilidad y pruebas

- El backend debe mantener el recorrido Controller → Service → Repository → PostgreSQL.
- Los controladores no deben acceder directamente a repositorios.
- Los repositorios deben usar `JdbcTemplate` y SQL explícito, sin ORM.
- Las migraciones deben ser versionadas y consecutivas; no deben modificarse las ya aplicadas.
- Debe existir una prueba reproducible para la lógica de negocio nueva o corregida.
- Las pruebas de integración deben usar exclusivamente `octano_test`.
- La documentación del módulo debe actualizarse cuando cambie su contrato.

### RNF-09. Auditoría y observabilidad

- Las operaciones relevantes deben registrar usuario y fecha.
- El health endpoint debe permitir un chequeo externo básico.
- Los errores deben devolver `ProblemDetail` con código HTTP adecuado.
- Los límites de solicitudes deben informar cabeceras de cuota.
- No se exige APM, trazas distribuidas ni métricas históricas en esta versión.

### RNF-10. Despliegue y configuración

- El backend debe escuchar en el puerto 8080 y el frontend en el 3000 en desarrollo.
- La URL del backend del proxy Nuxt debe configurarse con `NUXT_BACKEND_URL`.
- La URL pública del frontend debe configurarse con `PUBLIC_FRONTEND_URL` antes de imprimir QR.
- El perfil `prod` debe exigir una URL pública y rechazar localhost o loopback.
- La base de aplicación es `octano`; la de integración es `octano_test`.
- No debe crearse una base de demostración en el navegador ni usarse datos locales como respaldo.

---

## 5. Interfaces externas

### 5.1 Interfaz de usuario web

- Aplicación Nuxt 4 / Vue 3 con componentes Nuxt UI.
- Rutas principales: inicio, agenda, clientes, vehículos, inventario, presupuestos, órdenes, facturación, códigos QR, reportes, personal, login, registro y ficha pública `/qr/{codigo}`.
- Comunicación con el backend mediante `/api/...` y proxy interno.

### 5.2 API REST

- Formato JSON, autenticación Bearer JWT y errores `ProblemDetail`.
- Recursos principales: talleres, autenticación, usuarios, mecánicos, clientes, catálogo, vehículos, turnos, repuestos, stock, presupuestos, órdenes de trabajo, códigos QR, comprobantes, cobros, reportes y health.
- La documentación de endpoints por módulo está en `backend/README.md` y en `docs/`.

### 5.3 Base de datos

- PostgreSQL con esquema `octano`.
- Migraciones Flyway en `backend/src/main/resources/db/migration/`.
- Acceso mediante JDBC y `JdbcTemplate`, sin ORM.

### 5.4 Generación de QR

- Generación local de imágenes PNG con ZXing 3.5.4.
- La URL codificada se obtiene de `PUBLIC_FRONTEND_URL`.
- No se consulta ningún servicio externo de acortamiento ni de generación de QR.

### 5.5 Generación de PDF

- Presupuestos, comprobantes y hojas de etiquetas QR se generan en el navegador con jsPDF y jspdf-autotable.
- Los comprobantes incluyen leyenda de documento sin validez fiscal.
- No se exportan reportes de stock en PDF en esta versión.

### 5.6 Integraciones retiradas

- No se integra WhatsApp Business API ni ningún servicio de mensajería.
- No se integra ARCA, Web Services fiscales, CAE real ni certificados tributarios.
- No se integra una pasarela de pagos.
- No se integra almacenamiento multimedia externo.
- No se integra un catálogo externo de vehículos o repuestos.

---

## 6. Software y arquitectura

### 6.1 Stack tecnológico

| Capa | Tecnología | Uso |
| --- | --- | --- |
| Frontend | Nuxt 4, Vue 3, TypeScript | SPA/SSR, ruteo, componentes y estado. |
| UI | Nuxt UI | Componentes, formularios, modales y estilos. |
| PDF | jsPDF, jspdf-autotable | Presupuestos, comprobantes y plantillas QR. |
| Pruebas frontend | Jest | Pruebas unitarias de utilidades, APIs y componentes. |
| Backend | Java 27, Spring Boot 4.1.2 | API REST, seguridad y reglas de negocio. |
| Seguridad | Spring Security, JWT, BCrypt | Autenticación, autorización y hash de contraseñas. |
| Persistencia | PostgreSQL, JDBC, JdbcTemplate | SQL explícito y mapeo manual de filas. |
| Migraciones | Flyway | Esquema versionado y reproducible. |
| QR | ZXing 3.5.4 | Generación local de imágenes PNG. |
| Build backend | Maven Wrapper | Compilación, pruebas y empaquetado. |
| Pruebas backend | JUnit, Spring Boot Test | Pruebas unitarias e integración con PostgreSQL. |

### 6.2 Arquitectura

```text
Frontend → Controller → Service → Repository → PostgreSQL
```

- **Presentación:** controladores REST que reciben DTOs, validan formato y delegan.
- **Negocio:** servicios con reglas, transacciones y coordinación de módulos.
- **Acceso a datos:** repositorios con SQL explícito, `RowMapper` y sin ORM.
- **Compartido:** excepciones, validaciones y respuestas `ProblemDetail`.
- **Aislamiento:** el taller y el usuario se obtienen de la sesión, no del cuerpo.

### 6.3 Módulos implementados

| Módulo | Responsabilidad | Documentación |
| --- | --- | --- |
| `talleres` | Alta y configuración del taller. | `backend/README.md` |
| `autenticacion` | Registro, login, logout, cambio de contraseña y JWT. | `backend/README.md` |
| `usuarios` | Cuentas, roles y estados. | `backend/README.md` |
| `mecanicos` | Fichas de mecánicos y vínculo con cuentas. | `backend/README.md` |
| `clientes` | Clientes, documentos y condiciones de IVA. | `backend/README.md` |
| `condicionesiva` | Catálogo de condiciones de IVA. | `backend/README.md` |
| `aliquotasiva` | Catálogo de alícuotas de IVA. | `backend/README.md` |
| `catalogovehiculos` | Marcas, modelos y versiones de solo lectura. | `backend/README.md` |
| `vehiculos` | Vehículos, patentes y titularidad. | `backend/README.md` |
| `turnos` | Agenda, disponibilidad, estados y vínculo con OT. | `backend/README.md` |
| `repuestos` | Catálogo, precios y compatibilidades. | `backend/README.md` |
| `stock` | Movimientos y saldos. | `backend/README.md` |
| `presupuestos` | Cotizaciones, estados y conversión. | `backend/README.md` |
| `ordenes` | Órdenes, tareas, fotos, materiales y cierre. | `docs/ordenes-trabajo.md` |
| `codigosqr` | Lotes, asignación, impresión y ficha pública. | `docs/codigos-qr.md` |
| `comprobantes` | Comprobantes internos y cobros. | `docs/comprobantes-y-cobros.md` |
| `reportes` | Resumen, ingresos, trabajos, repuestos y stock. | `docs/reportes.md` |
| `compartido` | Excepciones, validaciones y errores `ProblemDetail`. | `AGENTS.md` |
| `integraciones` | Generación local de QR con ZXing. | `docs/codigos-qr.md` |
| `health` | Estado del servidor. | `backend/README.md` |

### 6.4 Despliegue local

| Componente | Comando / configuración |
| --- | --- |
| Backend | `.\mvnw.cmd spring-boot:run` en `backend/`, con `JAVA_HOME` al JDK 27. |
| Frontend | `npm run dev` en `frontend/`. |
| Backend URL | `http://127.0.0.1:8080`. |
| Frontend URL | `http://localhost:3000`. |
| Base de aplicación | `octano`. |
| Base de pruebas | `octano_test`. |
| Proxy Nuxt | `frontend/server/api/[...path].ts`. |

### 6.5 Decisiones de software

- No se utiliza ORM ni JPA.
- Las migraciones ya aplicadas no se modifican; se agrega una nueva versión.
- Las dependencias se administran con el BOM de Spring Boot cuando corresponde.
- Las operaciones indivisibles usan `@Transactional`.
- Las respuestas usan DTOs y no exponen entidades de persistencia.
- El frontend no reintroduce bases de demostración ni datos locales como respaldo.
- Las fotos privadas se descargan con JWT y se liberan como blobs.
- La facturación es interna y simulada; no hay integración fiscal.

---

## 7. Matriz de trazabilidad

| Requisito | Caso de uso | Caso de prueba (éxito) | Módulo / API |
| --- | --- | --- | --- |
| RF-01 Alta de taller | CU-01 Registro de taller | 1. Completar datos del taller y administrador. 2. Enviar alta. 3. Verificar taller, dueño y sesión creados. | `POST /api/talleres` |
| RF-02 Sesión | CU-02 Login y logout | 1. Iniciar sesión con credenciales válidas. 2. Acceder a un recurso privado. 3. Cerrar sesión y verificar rechazo del token. | `POST /api/auth/login`, `POST /api/auth/logout` |
| RF-03 Usuarios | CU-03 Alta de administrador | 1. Crear usuario ADMIN. 2. Iniciar sesión. 3. Verificar permisos y aislamiento. | `POST /api/usuarios` |
| RF-04 Mecánicos | CU-04 Alta de mecánico | 1. Crear mecánico con datos válidos. 2. Vincular cuenta MECANICO. 3. Desactivar y verificar revocación. | `POST /api/mecanicos` |
| RF-05 Clientes | CU-05 Alta y baja de cliente | 1. Crear cliente con documento válido. 2. Buscar por documento. 3. Dar de baja lógica y reactivar. | `POST /api/clientes` |
| RF-06 Catálogo | CU-06 Consulta de catálogo | 1. Seleccionar marca. 2. Listar modelos. 3. Listar versiones. 4. Verificar que no se puedan crear. | `GET /api/catalogo/...` |
| RF-07 Vehículos | CU-07 Alta y transferencia | 1. Crear vehículo con patente válida. 2. Transferir a otro cliente. 3. Consultar historial de titularidad. | `POST /api/vehiculos`, `PATCH /api/vehiculos/{id}/titular` |
| RF-08 Turnos | CU-08 Agendamiento y superposición | 1. Crear turno futuro. 2. Intentar superposición y recibir 409. 3. Autorizar como ADMIN. 4. Verificar orden pendiente. | `POST /api/turnos` |
| RF-09 Recepción y fotos | CU-09 Ingreso con peritaje | 1. Registrar ingreso. 2. Subir foto JPEG con sector. 3. Consultar foto con JWT. 4. Verificar que la ficha pública no la exponga. | `POST /api/ordenes-trabajo/{id}/fotos` |
| RF-10 Repuestos | CU-10 Alta de repuesto | 1. Crear repuesto con costo y margen. 2. Verificar precio público. 3. Consultar saldo inicial cero. | `POST /api/repuestos` |
| RF-11 Stock | CU-11 Movimiento de stock | 1. Registrar entrada. 2. Registrar salida. 3. Intentar salida sin saldo y recibir error. 4. Consultar historial. | `POST /api/repuestos/{id}/movimientos` |
| RF-12 Compatibilidad | CU-12 Filtrado por vehículo | 1. Asociar repuesto a modelo/versión. 2. Consultar repuestos con `vehiculoId`. 3. Verificar que solo aparezcan compatibles. | `GET /api/repuestos?vehiculoId=...` |
| RF-13 Presupuestos | CU-13 Presupuesto a OT | 1. Crear presupuesto con mano de obra y repuestos. 2. Aceptar. 3. Crear OT vinculada. 4. Verificar importes históricos. | `POST /api/presupuestos`, `POST /api/ordenes-trabajo` |
| RF-14 OT planificación | CU-14 Alta de OT sin turno | 1. Crear OT con mecánico y materiales. 2. Verificar stock no reservado. 3. Editar antes del inicio. | `POST /api/ordenes-trabajo` |
| RF-15 OT ejecución | CU-15 Consumo y cierre | 1. Iniciar OT. 2. Verificar descuento atómico. 3. Registrar diagnóstico y tareas. 4. Finalizar con kilometraje válido. | `POST /api/ordenes-trabajo/{id}/inicio`, `POST /{id}/finalizacion` |
| RF-16 Próximos mantenimientos | CU-16 Service con intervalo | 1. Finalizar OT SERVICE con 10.000 km de intervalo. 2. Verificar próximo kilometraje. 3. Consultar ficha pública. | `POST /api/ordenes-trabajo/{id}/finalizacion` |
| RF-17 Comprobantes | CU-17 Emisión interna | 1. Crear borrador desde OT finalizada. 2. Emitir. 3. Verificar número interno, copias y leyenda sin validez fiscal. | `POST /api/comprobantes/desde-orden/{id}`, `POST /{id}/emision` |
| RF-18 Cobros | CU-18 Cobro parcial | 1. Cobrar la mitad del total. 2. Verificar saldo. 3. Cobrar el resto. 4. Intentar un tercer cobro y recibir 400. | `POST /api/comprobantes/{id}/cobro` |
| RF-19 QR | CU-19 Lote y asignación | 1. Generar lote de 16. 2. Asignar un código a un vehículo. 3. Reemplazarlo y verificar que el anterior quede inutilizado. | `POST /api/codigos-qr/lotes`, `PUT /api/codigos-qr/{codigo}/vehiculo` |
| RF-20 Ficha pública | CU-20 Lectura pública | 1. Escanear QR asignado. 2. Verificar vehículo, último service y última distribución. 3. Verificar ausencia de datos personales. | `GET /api/publico/qr/{codigo}` |
| RF-21 Tablero | CU-21 Tablero operativo | 1. Abrir inicio con sesión. 2. Verificar órdenes, turnos y stock. 3. Como ADMIN, verificar cobros y saldos. | `GET /api/ordenes-trabajo`, `GET /api/turnos`, `GET /api/reportes/resumen` |
| RF-22 Reportes | CU-22 Reporte mensual | 1. Consultar ingresos del mes. 2. Verificar total, serie diaria y medios. 3. Consultar trabajos y stock. | `GET /api/reportes/...` |
| RF-23 Aislamiento | CU-23 Acceso cruzado | 1. Iniciar sesión en taller A. 2. Solicitar un recurso del taller B. 3. Verificar 404. | Todos los endpoints privados |
| RF-24 Búsqueda | CU-24 Búsqueda tolerante | 1. Buscar "jose" y encontrar "José". 2. Buscar patente sin guiones. 3. Verificar paginación. | `GET /api/clientes`, `/vehiculos`, `/repuestos` |
| RF-25 Salud y límites | CU-25 Health y 429 | 1. Consultar `/api/health`. 2. Superar el límite de login. 3. Verificar 429 y cabeceras. | `GET /api/health`, `POST /api/auth/login` |

---

## 8. Anexo A. Cumplimiento del SRS anterior

Leyenda:

- **Cumple:** el requisito está implementado y es verificable.
- **Cumple con ajustes:** se implementó con un cambio de regla o de validación respecto del texto original.
- **Cumple parcial:** existe una parte, pero falta un subrequisito relevante.
- **No cumple:** no está implementado.
- **No verificado:** no hay evidencia suficiente para afirmar su cumplimiento.
- **Se retira:** el requisito deja de formar parte del alcance.

### A.1 Requisitos funcionales

| Requisito original | Estado | Evidencia y brecha |
| --- | --- | --- |
| RF-01 Clientes: alta, edición, baja lógica y búsqueda por nombre, documento, teléfono y correo. | Cumple parcial | Alta, edición, baja lógica, documento único y búsqueda por nombre/documento/correo. La búsqueda no incluye teléfono. El teléfono pasó a ser obligatorio y se agregó condición de IVA. |
| RF-02 Vehículos: patente, marca, modelo y año obligatorios; motorización y kilometraje opcionales. | Cumple con ajustes | Patente, modelo y año obligatorios; la marca se deriva del modelo. La versión reemplaza a la motorización y es opcional. El kilometraje es opcional y distingue desconocido de cero. |
| RF-03 Turnos: calendario interactivo, franjas, vehículo, motivo, solapamiento y estados. | Cumple parcial | Agenda de día y semana, franjas, motivo, solapamiento, autorización de ADMIN y estados. No hay vista mensual de calendario. Se agregó NO_ASISTIO. |
| RF-04 Peritaje: captura desde cámara y clasificación por sector, incluido "Detalles de Chapa". | Cumple parcial | Fotos por sector y límites de tamaño. La carga usa selector de archivos, no una API de cámara en tiempo real. Los sectores no incluyen "Detalles de Chapa"; se usan Detalle mecánico y Bajo chasis/motor. |
| RF-05 Inventario: catálogo, precios, stock, matriz de compatibilidad por marca/modelo/rango de años/motorización, filtrado y alertas. | Cumple parcial | Catálogo, costo, margen, precio público, stock mínimo, compatibilidad por modelo/versión, filtrado por vehículo y alertas. **No se modela rango de años**: la compatibilidad es por modelo y versión. |
| RF-06 Presupuestos: mano de obra y repuestos; conversión directa a OT. | Cumple | Cotizaciones con ítems, estados, cálculo de importes y creación de OT vinculada con aceptación transaccional. |
| RF-07 OT: creación, asignación, diagnóstico, tareas, repuestos, observaciones y descuento automático de stock. | Cumple con ajustes | La OT incluye todo el flujo. El stock no se descuenta al planificar: se consume al iniciar la orden o al agregar materiales durante el trabajo, y se devuelve al quitar renglones. |
| RF-08 Notificaciones automáticas por WhatsApp al finalizar la OT. | Se retira | No hay integración de mensajería. El requisito sale del alcance de la versión 2.0. |
| RF-09 Histórico y ficha digital por QR: historial de servicios, distribución, kilometrajes, repuestos y nombre del taller. | Cumple parcial | QR único, asignación, impresión y ficha pública. La ficha muestra **el último service y la última distribución**, no el historial cronológico completo ni talleres intervinientes de otras organizaciones. |
| RF-10 Facturación electrónica con ARCA, CAE, vencimiento, código fiscal y PDF reglamentario. | Se retira y reemplaza | Se implementan comprobantes internos A/B/C con numeración propia, copias históricas, cobros y PDF sin validez fiscal. El PDF muestra un CAE simulado fijo y la leyenda de documento sin validez fiscal; no hay autorización real ni PDF reglamentario. |
| RF-11 Reportes: OT mensuales, facturas sin cobrar e ingresos mensuales. | Cumple | Reportes de resumen, ingresos, trabajos, repuestos y stock actual. Los ingresos se calculan sobre cobros; los saldos pendientes incluyen comprobantes emitidos con saldo. |
| Administrador: personal y sueldos; compras y finanzas. | Cumple parcial | Hay gestión de personal, usuarios, mecánicos y reportes de cobros. **No hay liquidación de sueldos, comisiones ni gestión de compras a proveedores.** |
| Configuración de parámetros fiscales de ARCA. | Se retira | No aplica al alcance sin facturación fiscal. |
| Almacenamiento multimedia externo. | No cumple / fuera de alcance | Las fotos se guardan en PostgreSQL. No se integró almacenamiento externo. |

### A.2 Requisitos no funcionales

| Requisito original | Estado | Evidencia y brecha |
| --- | --- | --- |
| RNF-01 Rendimiento: consultas de stock, compatibilidades y clientes en menos de 0,5 s. | No verificado | No hay prueba de carga ni medición reproducible. El diseño usa paginación e índices, pero no se demostró el objetivo. |
| RNF-02 Disponibilidad: 99,5 % mensual. | No verificado / no garantizado | No hay SLA, despliegue de producción ni monitor continuo configurado. El health endpoint existe, pero no mide disponibilidad histórica. |
| RNF-03 Seguridad: cifrado de claves y certificados, control por roles. | Cumple parcial | BCrypt, JWT, roles, aislamiento por taller, SQL parametrizado, límites por IP y validación de archivos. No hay certificados fiscales porque se retiró ARCA. La terminación HTTPS depende de la infraestructura y no está definida en el repositorio. |
| RNF-04 Usabilidad: interfaz apropiada e intuitiva. | Cumple parcial | Interfaz responsive, etiquetas, teclado, estados de carga/error/vacío y movimiento reducido. No hay auditoría formal de accesibilidad ni pruebas con usuarios. |
| RNF-03/Interfaces: exportación de reportes de stock en PDF. | No cumple | Se exportan presupuestos, comprobantes y hojas QR en PDF. Los reportes de stock no tienen exportación PDF. |
| Restricción: frontend Vue 3 + Vite. | Cumple con actualización | Se usa Nuxt 4 sobre Vue 3 y Vite. La restricción tecnológica se actualiza en la versión 2.0. |
| Restricción: backend Java / Spring Boot; PostgreSQL. | Cumple | Java 27, Spring Boot 4.1.2, PostgreSQL, JDBC y Flyway. |

### A.3 Defectos detectados en la matriz de trazabilidad anterior

| Punto | Problema |
| --- | --- |
| CU-01 Alta de cliente | El caso de prueba pedía teléfono obligatorio y no incluía el documento, aunque RF-01 lo declara obligatorio. Contradecía también la obligatoriedad del teléfono. |
| CU-02 Alta de vehículo | No incluía la patente, que es obligatoria, y no validaba la unicidad por taller. |
| CU-04 Carga de fotos | No verificaba la clasificación por sector ni los límites de tamaño y tipo. |
| CU-06 Conversión a OT | Partía de un turno y no de un presupuesto, por lo que no probaba la conversión de presupuesto a OT. |
| CU-08 WhatsApp | Queda eliminado junto con RF-08. |
| CU-10 Facturación ARCA | Queda eliminado y se reemplaza por emisión de comprobante interno. |
| CU-11 Dashboard | Sumaba facturas del mes, pero el sistema informa cobros reales y saldos pendientes, no total facturado. |
| Matriz general | No cubría autenticación, usuarios, mecánicos, stock, compatibilidad, cobros, QR, aislamiento por taller ni auditoría. |

### A.4 Brechas priorizadas

| Prioridad | Brecha | Acción sugerida |
| --- | --- | --- |
| Alta | RNF-01 y RNF-02 sin medición | Definir un entorno de referencia, medir latencias y configurar monitoreo antes de afirmar cumplimiento. |
| Alta | Compatibilidad sin rango de años | Decidir si se agrega rango de años al modelo o se corrige el requisito para que coincida con modelo/versión. |
| Alta | Alcance de sueldos, compras y finanzas | Declararlos explícitamente fuera de alcance o planificar los módulos. |
| Media | Ficha pública sin historial completo | Definir si el requisito es "último mantenimiento" o "historial completo"; hoy solo se publica el último de cada tipo. |
| Media | Reportes de stock sin PDF | Agregar exportación o retirar el requisito de interfaz. |
| Media | Captura de fotos sin API de cámara | Mantener el selector de archivos y documentarlo, o implementar captura con `getUserMedia`. |
| Baja | Búsqueda de clientes sin teléfono | Agregar teléfono al criterio de búsqueda si se considera necesario. |
| Baja | Sectores de fotos sin "Detalles de Chapa" | Unificar el catálogo de sectores con el requisito o actualizar el requisito. |
| Baja | Agenda sin vista mensual | Agregar vista mensual si "calendario interactivo" se interpreta literalmente. |

---

## 9. Conclusión

La versión 2.0 del SRS refleja el software efectivamente construido: un sistema multi-taller con autenticación, gestión operativa completa, inventario, órdenes, comprobantes internos, cobros, QR y reportes.

Las integraciones de WhatsApp y ARCA se retiran del alcance. La facturación queda limitada a comprobantes internos sin validez fiscal. Las brechas principales no son de funcionalidad operativa, sino de verificación no funcional (rendimiento y disponibilidad), de alcance (sueldos, compras y finanzas) y de detalle (rango de años, historial público completo y exportación de reportes).
