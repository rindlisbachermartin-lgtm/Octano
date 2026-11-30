package com.octano.backend.health.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {
    @GetMapping("/api/health")
    public ResponseEntity<Respuesta> health() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Respuesta("UP"));
    }

    public record Respuesta(String status) { }
}
