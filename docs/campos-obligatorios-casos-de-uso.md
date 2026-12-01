# Campos obligatorios por caso de uso

Referencia para redactar los pasos de cada CU. Se basa en las validaciones reales del backend (`@NotBlank`, `@NotNull`, `@Size`, `@Pattern`) y en el SRS.

**Leyenda**

- **(oblig)**: el servidor rechaza la operación si falta o es inválido.
- **(cond.)**: obligatorio solo cuando se cumple la condición indicada.
- **(no oblig)**: opcional; puede omitirse.
- **(auto)**: lo genera o calcula el sistema, no se ingresa.

> Los datos de auditoría (usuario, fecha de alta y modificación) y el `tallerId` salen siempre de la sesión. No se envían en el cuerpo.

---

## CU-01 — Registro de taller (RF-01)

**Paso 1. Datos del taller**

1. Nombre del taller — **(oblig)**, hasta 120 caracteres.
2. Calle — **(oblig)**, hasta 150 caracteres.
3. Altura — **(oblig)**, entero mayor o igual a 0.
4. Teléfono del taller — **(oblig)**, entre 6 y 30 caracteres, con al menos un número.

**Paso 2. Cuenta administradora**

5. Correo electrónico — **(oblig)**, formato válido, único, hasta 254 caracteres; se normaliza a minúsculas.
6. Contraseña — **(oblig)**, entre 12 y 72 caracteres (y máximo 72 bytes UTF-8).
7. Repetir contraseña — **(oblig)**, solo en pantalla; debe coincidir.
8. Nombre y apellido del administrador — **no se piden** en el alta.
9. CUIT, ingresos brutos, inicio de actividades y condición de IVA — **(no oblig)** en el alta; pasan a **(oblig)** al editar el taller.

**Paso 3. Enviar alta**

10. Sin campos adicionales.

**Paso 4. Verificar**

11. Taller activo, usuario marcado como dueño con rol ADMIN y sesión JWT devuelta — **(auto)**.

---

## CU-02 — Login y logout (RF-02)

**Login**

1. Correo electrónico — **(oblig)**, hasta 254 caracteres.
2. Contraseña — **(oblig)**, hasta 72 caracteres.

**Acceso a recurso privado**

3. Encabezado `Authorization: Bearer <token>` — **(oblig)**.

**Logout**

4. Sin campos. Revoca todos los tokens del usuario, incluidos los de otros dispositivos — **(auto)**.

**Cambio de contraseña (si se incluye en la prueba)**

5. Contraseña actual — **(oblig)**.
6. Contraseña nueva — **(oblig)**, 12 a 72 caracteres.

---

## CU-03 — Alta de recepcionista (RF-03)

> **Atención:** en la versión actual **no existe el rol RECEPCION**. Los roles disponibles son **ADMIN** y **MECANICO**. La prueba debe replantearse como “Alta de administrador” (cuenta de personal) o corregir el CU.

**Paso 1. Datos personales**

1. Nombre — **(oblig)**, 2 a 90 caracteres, solo letras.
2. Apellido — **(oblig)**, hasta 90 caracteres, solo letras.
3. Teléfono — **(oblig)**, 10 a 15 números con código de área.
4. Fecha de inicio — **(oblig)**, no puede ser futura.

**Paso 2. Credenciales**

5. Correo electrónico — **(oblig)**, formato válido, único, hasta 254 caracteres.
6. Contraseña inicial — **(oblig)**, 12 a 72 caracteres.
7. Repetir contraseña — **(oblig)**, solo en pantalla.
8. Rol — **(oblig)**; en este caso ADMIN (se elige con la acción, no se escribe).
9. Mecánico vinculado (`mecanicoId`) — **(no oblig)** para ADMIN; **(oblig)** solo si el rol es MECANICO.

**Paso 3. Iniciar sesión y verificar aislamiento**

10. Correo y contraseña — **(oblig)**.
11. Sin campos: se verifica que solo vea datos de su taller y que no pueda operar sobre otro — **(auto)**.

---

## CU-04 — Alta de mecánico (RF-04)

**Paso 1. Datos del mecánico**

1. Nombre — **(oblig)**, 2 a 90 caracteres, solo letras.
2. Apellido — **(oblig)**, hasta 90 caracteres, solo letras.
3. Teléfono — **(oblig)**, 10 a 15 números con código de área.
4. Fecha de inicio — **(oblig)**, no puede ser futura.
5. Calle — **(no oblig)**, hasta 150 caracteres.
6. CUIT/CUIL — **(no oblig)**, 11 números con dígito verificador válido.

**Paso 2. Vincular cuenta MECANICO**

7. Mecánico a vincular — **(oblig)**, debe estar activo y ser del mismo taller.
8. Correo electrónico — **(oblig)**, único, hasta 254 caracteres.
9. Contraseña inicial — **(oblig)**, 12 a 72 caracteres.
10. Repetir contraseña — **(oblig)**, solo en pantalla.
11. Rol — **(oblig)**: MECANICO.
12. Nombre, apellido, teléfono y fecha de inicio de la cuenta — **(oblig)** en pantalla.

**Paso 3. Desactivar y verificar revocación**

13. Estado activo — **(oblig)**, booleano `false`.
14. Solo el dueño puede desactivar — **(auto)**: regla de permisos.
15. Revocación inmediata de tokens y desactivación de la cuenta vinculada — **(auto)**.

---

## CU-05 — Alta y baja de cliente (RF-05)

**Paso 1. Alta**

1. Nombre o razón social — **(oblig)**, 2 a 90 caracteres.
2. Documento — **(oblig)**, DNI de 7 u 8 dígitos o CUIT/CUIL de 11; único por taller.
3. Teléfono — **(oblig)**, 6 a 30 caracteres con números y separadores.
4. Condición de IVA — **(oblig)**, selección de una condición existente.
5. Correo electrónico — **(no oblig)**, formato válido, hasta 254 caracteres; se normaliza a minúsculas.
6. Calle — **(no oblig)**, hasta 150 caracteres.
7. Altura — **(no oblig)**, entero mayor o igual a 0.

**Paso 2. Buscar por documento**

8. Texto de búsqueda (`q`) — **(oblig)** para la búsqueda; acepta nombre, documento o correo.
9. Paginación y estado — **(no oblig)**.

**Paso 3. Baja lógica y reactivación**

10. Estado activo — **(oblig)**, booleano `false` para la baja y `true` para reactivar.
11. El documento no se libera y los datos no se borran — **(auto)**.

---

## CU-06 — Consulta de catálogo (RF-06)

1. Marca — **(oblig)** para listar modelos.
2. Modelo — **(oblig)** para listar versiones.
3. Versión — **(no oblig)**.
4. No se ingresan datos de alta: el catálogo es de solo lectura — sin campos de creación.

---

## CU-07 — Alta y transferencia de vehículo (RF-07)

**Paso 1. Alta**

1. Cliente titular — **(oblig)**, cliente activo del taller.
2. Modelo — **(oblig)**, del catálogo.
3. Versión — **(no oblig)**, debe pertenecer al modelo elegido.
4. Patente — **(oblig)**, formato `ABC-123` o `AB-123-CD`; única por taller.
5. Año — **(oblig)**, entre 1900 y el año siguiente al actual.
6. Kilometraje — **(no oblig)**, entero entre 0 y 9.999.999; si se omite queda como desconocido (`null`), distinto de 0.
7. Marca — **(auto)**: se deriva del modelo, no se ingresa.

**Paso 2. Transferencia**

8. Nuevo cliente titular — **(oblig)**, cliente activo del taller.

**Paso 3. Historial de titularidad**

9. Sin campos: se registra automáticamente cada cambio de titular — **(auto)**.

---

## CU-08 — Agendamiento y superposición (RF-08)

1. Cliente — **(oblig)**, activo.
2. Vehículo — **(oblig)**, activo y del cliente elegido.
3. Fecha — **(oblig)**, futura en hora de Argentina.
4. Hora de inicio — **(oblig)**, sin segundos.
5. Hora de fin — **(oblig)** según el SRS; debe ser posterior a la de inicio y del mismo día. La API la acepta nula, pero la prueba debe enviarla.
6. Motivo de visita — **(oblig)**, hasta 500 caracteres.
7. Presupuesto — **(no oblig)**; si se informa, debe ser del mismo cliente y vehículo.
8. Confirmar superposición — **(cond.)**: solo ADMIN, y solo cuando existe un turno superpuesto.

---

## CU-09 — Ingreso con peritaje fotográfico (RF-09)

**Paso 1. Registrar ingreso**

1. Sin campos: se ejecuta sobre un turno u orden existente (`POST /{id}/ingreso`).

**Paso 2. Subir foto**

2. Sector — **(oblig)**, uno de: Tablero/kilometraje, Frente, Trasera, Lateral izquierdo, Lateral derecho, Detalle mecánico, Bajo chasis/motor.
3. Archivo — **(oblig)**: JPEG o PNG, hasta 1 MiB y 16 megapíxeles; máximo 8 fotos por orden.
4. Contenido real de la imagen verificado por el servidor — **(auto)**.

**Paso 3. Consultar foto con JWT**

5. Encabezado `Authorization: Bearer <token>` — **(oblig)**.

**Paso 4. Ficha pública**

6. Sin campos: se verifica que la foto no aparezca en la ficha pública — **(auto)**.

---

## CU-10 — Alta de repuesto (RF-10)

1. Código OEM — **(oblig)**, hasta 80 caracteres; se normaliza a mayúsculas y es único por taller.
2. Descripción — **(oblig)**, hasta 250 caracteres.
3. Marca — **(oblig)**, hasta 80 caracteres.
4. Precio de costo — **(oblig)**, mayor o igual a 0, hasta 2 decimales.
5. Margen — **(oblig)**, mayor o igual a 0, hasta 2 decimales.
6. Stock mínimo — **(oblig)**, mayor o igual a 0, hasta 3 decimales.
7. Precio público — **(auto)**: costo × (1 + margen / 100), redondeo HALF_UP a 2 decimales.
8. Saldo inicial — **(auto)**: 0, registrado como movimiento.

---

## CU-11 — Movimiento de stock (RF-11)

1. Tipo — **(oblig)**: ENTRADA, SALIDA o AJUSTE.
2. Cantidad — **(oblig)**: mayor que 0 para ENTRADA y SALIDA; mayor o igual a 0 para AJUSTE (saldo final contado).
3. Motivo — **(no oblig)**, hasta 250 caracteres.
4. Saldo anterior, variación, saldo posterior, usuario y fecha — **(auto)**.

---

## CU-12 — Compatibilidad de repuesto (RF-12)

1. Repuesto — **(oblig)**, por ruta (`/repuestos/{id}/compatibilidades`).
2. Modelo — **(oblig)**.
3. Versión — **(no oblig)**; vacía significa todas las versiones del modelo.
4. Consulta por vehículo: `vehiculoId` — **(oblig)** para filtrar el catálogo compatible.

---

## CU-13 — Presupuesto a orden de trabajo (RF-13)

**Paso 1. Crear presupuesto**

1. Cliente — **(oblig)**, activo.
2. Vehículo — **(oblig)**, activo y del cliente.
3. Descripción del trabajo — **(oblig)**, hasta 2000 caracteres.
4. Mano de obra — **(oblig)**, mayor o igual a 0, hasta 2 decimales.
5. Porcentaje de IVA — **(oblig)**, entre 0 y 100 (21 por defecto).
6. Tipos de trabajo — **(oblig)**, al menos uno: SERVICE, DISTRIBUCION u OTRO; máximo 3.
7. Ítems — **(oblig)** enviar la lista, pero **puede estar vacía**, hasta 200 renglones.
   1. Repuesto — **(no oblig)**.
   2. Descripción — **(oblig)** si el ítem es manual; con repuesto se copia del catálogo.
   3. Cantidad — **(oblig)**, mayor que 0, hasta 3 decimales.
   4. Precio unitario — **(oblig)** si es manual; con repuesto se toma el público salvo precio negociado.

**Paso 2. Aceptar**

8. Estado — **(oblig)**: ACEPTADO.

**Paso 3. Crear OT vinculada**

9. Sin campos extra: se vincula el presupuesto y se copian sus renglones — **(auto)**.

**Paso 4. Verificar importes históricos**

10. Sin campos: los precios y descripciones quedan congelados — **(auto)**.

---

## CU-14 — Alta de OT sin turno (RF-14)

1. Vehículo — **(oblig)**, activo y con titular activo.
2. Mecánico — **(oblig)**, activo y del taller.
3. Descripción — **(oblig)**, hasta 2000 caracteres.
4. Tipos de trabajo — **(oblig)**, al menos uno; máximo 3.
5. Mano de obra — **(oblig)**, mayor o igual a 0.
6. Porcentaje de IVA — **(oblig)**, entre 0 y 100.
7. Presupuesto — **(no oblig)**.
8. Indicaciones — **(no oblig)**, hasta 4000 caracteres.
9. Materiales adicionales — **(no oblig)**, hasta 200 renglones.
   1. Repuesto — **(no oblig)**.
   2. Descripción — **(oblig)** si es manual.
   3. Cantidad — **(oblig)**, mayor que 0.
   4. Precio unitario — **(oblig)** si es manual.
10. Cliente — **no se envía**: se obtiene del vehículo — **(auto)**.
11. Verificar que el stock no se reserve — **(auto)**: validar disponibilidad no descuenta.

---

## CU-15 — Ejecución y cierre de OT (RF-15)

**Paso 1. Iniciar OT**

1. Sin campos. Descuenta los materiales en una sola transacción — **(auto)**.

**Paso 2. Registrar diagnóstico y tareas (en proceso)**

2. Diagnóstico — **(no oblig)**, hasta 4000 caracteres.
3. Kilometraje — **(no oblig)** durante el trabajo.
4. Observaciones del mecánico — **(no oblig)**, hasta 4000 caracteres.
5. Descripción de tarea — **(oblig)** al crear una tarea, hasta 500 caracteres.
6. Tarea completada — **(oblig)**, booleano al marcar/desmarcar.

**Paso 3. Finalizar**

7. Kilometraje — **(oblig)**, entero entre 0 y 9.999.999, igual o mayor al actual del vehículo.
8. Observaciones — **(no oblig)**, hasta 4000 caracteres.
9. Aceite — **(cond.)**: obligatorio si la OT incluye SERVICE, hasta 120 caracteres.
10. Filtros — **(oblig)** enviar la lista (puede ir vacía), máximo 4: ACEITE, AIRE, HABITACULO, COMBUSTIBLE.
11. Componentes de distribución — **(no oblig)**, lista; solo válida si la OT incluye DISTRIBUCION.
12. Intervalo de service (`intervaloServiceKm`) — **(cond.)**: obligatorio si la OT incluye SERVICE.
13. Intervalo de distribución (`intervaloDistribucionKm`) — **(cond.)**: obligatorio si la OT incluye DISTRIBUCION.
14. No es obligatorio completar todas las tareas para cerrar — regla del sistema.

---

## CU-16 — Service con intervalo (RF-16)

1. Intervalo de service — **(oblig)**, entero mayor que 0; cierre + intervalo no debe superar 9.999.999 km.
2. Próximo kilometraje de service — **(auto)**: kilometraje de cierre + intervalo.
3. Ficha pública — solo lectura, sin campos.

---

## CU-17 — Comprobante interno (RF-17)

**Paso 1. Crear borrador (manual o desde OT finalizada)**

1. Orden de trabajo — **(no oblig)** en el alta manual; obligatoria si se copia desde una orden.
2. Vehículo — **(oblig)**, activo.
3. Descripción — **(oblig)**, hasta 2000 caracteres.
4. Mano de obra — **(oblig)**, mayor o igual a 0.
5. Porcentaje de IVA — **(oblig)**, entre 0 y 100.
6. Ítems — **(oblig)** enviar la lista (puede estar vacía), hasta 200 renglones.
   1. Repuesto — **(no oblig)**.
   2. Descripción — **(oblig)** si es manual.
   3. Cantidad — **(oblig)**, mayor que 0.
   4. Precio unitario — **(no oblig)** con repuesto (toma el vigente); **(oblig)** en renglón manual.
7. Condición de IVA del emisor — **(no oblig)**; si falta se usa la del taller.
8. Condición de IVA del receptor — **(no oblig)**; si falta se usa la del cliente.
9. Punto de venta — **(no oblig)**, por defecto 3.

**Paso 2. Emitir**

10. Sin campos. Asigna tipo A/B/C, numeración interna por taller, copias históricas y leyenda “sin validez fiscal” — **(auto)**.
11. Total distinto de 0 — regla del sistema.

---

## CU-18 — Cobro parcial (RF-18)

1. Medio de pago — **(oblig)**: EFECTIVO, TRANSFERENCIA, TARJETA_DEBITO, TARJETA_CREDITO o MERCADO_PAGO.
2. Importe — **(no oblig)**: si se omite se cobra todo el saldo; si se informa, mayor que 0, hasta 2 decimales y no mayor al saldo.
3. Observaciones — **(no oblig)**, hasta 1000 caracteres.
4. Fecha y hora, usuario, pagado y saldo — **(auto)**.

---

## CU-19 — Lote y asignación de QR (RF-19)

**Paso 1. Generar lote**

1. Sin campos: genera exactamente 16 códigos disponibles con prefijo `OCT-` — **(auto)**.

**Paso 2. Asignar**

2. Vehículo — **(oblig)**, activo y del taller.
3. Código QR — **(oblig)** al reemplazar o desvincular.

**Paso 3. Hoja de impresión**

4. Lista de códigos — **(oblig)**, exactamente 16 códigos distintos no impresos.
5. Registro de impresión — **(oblig)**, acción explícita posterior.

---

## CU-20 — Ficha pública por QR (RF-20)

1. Código QR — **(oblig)**, en la URL (`GET /api/publico/qr/{codigo}`).
2. Autenticación — **no requiere**.
3. No se ingresan datos: solo lectura.

---

## CU-21 — Tablero operativo (RF-21)

1. Sin campos de entrada. Requiere sesión válida — **(oblig)** implícita.
2. Cobros y saldos del mes visibles solo para ADMIN — regla de permisos.

---

## CU-22 — Reporte mensual (RF-22)

1. `desde` — **(no oblig)**, formato `yyyy-MM-dd`; por defecto el primer día del mes de `hasta`.
2. `hasta` — **(no oblig)**, formato `yyyy-MM-dd`; por defecto hoy en Argentina.
3. Rango máximo de 366 días; fechas invertidas o inválidas devuelven 400 — **(auto)**.
4. Solo ADMIN — regla de permisos.

---

## Resumen de altas (para la tabla de pruebas)

| CU | Campos obligatorios mínimos |
|---|---|
| CU-01 | taller: nombre, calle, altura, teléfono; cuenta: correo, contraseña |
| CU-02 | correo, contraseña |
| CU-03 | nombre, apellido, teléfono, fecha de inicio, correo, contraseña, rol |
| CU-04 | nombre, apellido, teléfono, fecha de inicio (+ correo y contraseña al vincular cuenta) |
| CU-05 | nombre/razón social, documento, teléfono, condición de IVA |
| CU-06 | ninguno (solo lectura) |
| CU-07 | cliente titular, modelo, patente, año |
| CU-08 | cliente, vehículo, fecha, hora de inicio, hora de fin, motivo |
| CU-09 | sector y archivo de la foto |
| CU-10 | código OEM, descripción, marca, precio de costo, margen, stock mínimo |
| CU-11 | tipo y cantidad |
| CU-12 | modelo (versión opcional) |
| CU-13 | cliente, vehículo, descripción, mano de obra, % IVA, tipos de trabajo, lista de ítems |
| CU-14 | vehículo, mecánico, descripción, tipos de trabajo, mano de obra, % IVA |
| CU-15 | kilometraje al finalizar (+ aceite e intervalo si es SERVICE) |
| CU-16 | intervalo de service |
| CU-17 | vehículo, descripción, mano de obra, % IVA, lista de ítems |
| CU-18 | medio de pago (importe opcional = saldo completo) |
| CU-19 | vehículo al asignar (el lote se genera solo) |
| CU-20 | código QR en la URL |
| CU-21 | ninguno |
| CU-22 | ninguno (desde/hasta opcionales) |
