# Octano

Sistema de gestión de talleres mecánicos, separado en dos proyectos:

```text
frontend/   Nuxt 4 + Vue 3, recursos, dependencias y pruebas del frontend
backend/    Java 27 + Spring Boot 4.1.2, con Maven Wrapper
docs/       Documentación y modelo de datos
```

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

Disponible en `http://localhost:3000`. Desde esa misma carpeta:

```powershell
npm test
npm run test:security
npm run build
```

Los tests de Jest están en `frontend/tests/unit/`. Los demás están en `frontend/tests/otros/`.
Más información en [frontend/README.md](frontend/README.md).

## Backend

Requiere un JDK 27. Maven Wrapper descarga la versión de Maven definida por el proyecto, por lo que no hace falta instalar Maven por separado. `JAVA_HOME` debe apuntar al JDK.

Antes de arrancar, configurar la contraseña local y crear las bases PostgreSQL siguiendo [backend/README.md](backend/README.md). La aplicación utiliza `octano`; las pruebas de integración utilizan `octano_test`. El acceso a datos utiliza JDBC con SQL explícito y Flyway para las migraciones, sin ORM.

Desde la raíz del proyecto, en otra terminal:

```powershell
npm run backend
```

El comando entra en `backend/` y utiliza el JDK 27 instalado en `C:\Program Files\Java\jdk-27` para ese proceso. Mantener la terminal abierta; detener con `Ctrl+C`.

También puede iniciarse directamente con Maven Wrapper:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

El servidor utiliza el puerto `8080` en `127.0.0.1`. Ya están disponibles `/api/talleres`, `/api/condiciones-iva`, `/api/auth` y `/api/usuarios`; abrir `/` devolverá 404. Los métodos y ejemplos están en [backend/README.md](backend/README.md).

Para ejecutar la prueba de arranque y generar el JAR:

```powershell
.\mvnw.cmd verify
```

En Linux o macOS se utiliza `./mvnw` en lugar de `.\mvnw.cmd`.

## Arquitectura de tres capas

El backend sigue este recorrido:

```text
Frontend → Controller → Service → Repository → Base de datos
```

| Capa | Paquete Java | Responsabilidad |
| --- | --- | --- |
| Presentación | `com.octano.backend.<modulo>.controller` | Recibir peticiones HTTP y devolver respuestas. |
| Negocio | `com.octano.backend.<modulo>.service` | Validar reglas del negocio y coordinar operaciones. |
| Acceso a datos | `com.octano.backend.<modulo>.repository` | Consultar y guardar los datos. |

Los controladores llaman a los servicios; los servicios llaman a los repositorios. Los controladores no acceden directamente a los repositorios. Las reglas del negocio no van en los controladores ni en los repositorios.

Los paquetes se agrupan por funcionalidad: `talleres`, `usuarios`, `autenticacion` y `condicionesiva`. Por ejemplo, `talleres/controller`, `talleres/service` y `talleres/repository` reúnen las capas de Taller. Las respuestas utilizan DTOs. POST `/api/talleres` crea el taller y su administrador mediante el servicio de registro.

El registro y la sesión del frontend usan la API de Octano. Con los dos servidores en marcha, abrí [el registro](http://localhost:3000/registro) para crear un taller y su administrador. Las pantallas usan datos reales del taller y no incluyen modo demo ni una base de ejemplo en el navegador.

Las entregas se organizan por módulo. Cada rama `feature/<modulo>` contiene el frontend y el backend necesarios para revisar el módulo desde un solo checkout. Una vez aprobada la entrega, se integra a `main` y el siguiente módulo parte de esa versión.

El plan para empezar la API está en [docs/inicio-backend.md](docs/inicio-backend.md).

La arquitectura objetivo y las funcionalidades pendientes están detalladas en [docs/arquitectura.md](docs/arquitectura.md). La especificación de requisitos vigente está en [docs/srs.md](docs/srs.md).
