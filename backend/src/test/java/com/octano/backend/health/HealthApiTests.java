package com.octano.backend.health;

import com.octano.backend.autenticacion.security.SecurityConfig;
import com.octano.backend.health.controller.HealthController;
import com.octano.backend.usuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = HealthController.class, properties =
        "octano.jwt.secret=b2N0YW5vLWNsYXZlLWRlLXBydWViYXMtMzItYnl0ZXM=")
@Import({SecurityConfig.class, HealthApiTests.SeguridadPrueba.class})
class HealthApiTests {
    @TestConfiguration
    @EnableWebSecurity
    static class SeguridadPrueba { }

    @Autowired MockMvc api;
    @MockitoBean UsuarioRepository usuarios;

    @Test void healthEsPublicoSinConsultarLaBaseYLasRutasPrivadasSiguenProtegidas() throws Exception {
        api.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"status\":\"UP\"}"))
                .andExpect(header().string("Cache-Control", "no-store"));
        api.perform(get("/api/usuarios")).andExpect(status().isUnauthorized());
        verifyNoInteractions(usuarios);
    }
}
