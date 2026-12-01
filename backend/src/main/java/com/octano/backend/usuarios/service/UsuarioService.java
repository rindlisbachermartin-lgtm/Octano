package com.octano.backend.usuarios.service;

import com.octano.backend.autenticacion.security.SesionActual;
import com.octano.backend.autenticacion.service.AuthService;
import com.octano.backend.compartido.exception.DatosInvalidosException;
import com.octano.backend.compartido.exception.PermisoDenegadoException;
import com.octano.backend.compartido.exception.RecursoNoEncontradoException;
import com.octano.backend.mecanicos.entity.Mecanico;
import com.octano.backend.mecanicos.repository.MecanicoRepository;
import com.octano.backend.talleres.repository.TallerRepository;
import com.octano.backend.usuarios.dto.UsuariosDatos;
import com.octano.backend.usuarios.entity.Rol;
import com.octano.backend.usuarios.entity.Usuario;
import com.octano.backend.usuarios.repository.UsuarioRepository;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional(readOnly=true)
public class UsuarioService {
    private final UsuarioRepository usuarios;
    private final MecanicoRepository mecanicos;
    private final TallerRepository talleres;
    private final SesionActual sesion;
    private final PasswordEncoder passwords;
    public UsuarioService(UsuarioRepository usuarios, MecanicoRepository mecanicos, TallerRepository talleres,
                          SesionActual sesion, PasswordEncoder passwords) {
        this.usuarios=usuarios; this.mecanicos=mecanicos; this.talleres=talleres; this.sesion=sesion; this.passwords=passwords;
    }
    public List<UsuariosDatos.Respuesta> listar() {
        return usuarios.findByTallerIdOrderById(sesion.tallerId()).stream().map(UsuariosDatos.Respuesta::desde).toList();
    }
    public UsuariosDatos.Respuesta obtener(long id) {
        return usuarios.findByIdAndTallerId(id,sesion.tallerId()).map(UsuariosDatos.Respuesta::desde)
            .orElseThrow(()->new RecursoNoEncontradoException("No existe el usuario solicitado."));
    }
    @Transactional public UsuariosDatos.Respuesta crear(UsuariosDatos.Alta solicitud) {
        AuthService.validarPassword(solicitud.password());
        Usuario usuario=new Usuario();
        usuario.setTallerId(sesion.tallerId());
        usuario.setEmail(AuthService.normalizarEmail(solicitud.email()));
        if(usuarios.findByEmail(usuario.getEmail()).isPresent()) throw new DatosInvalidosException("El correo ya está registrado.");
        // Orden consistente de bloqueo: primero el taller y luego el mecánico.
        talleres.findLockedById(sesion.tallerId()).orElseThrow();
        if(solicitud.rol()==Rol.MECANICO) {
            if(solicitud.mecanicoId()==null) throw new DatosInvalidosException("Seleccioná el mecánico del usuario.");
            mecanicos.findLockedByIdAndTallerId(solicitud.mecanicoId(), sesion.tallerId()).filter(Mecanico::getActivo)
                .orElseThrow(()->new RecursoNoEncontradoException("No existe un mecánico activo con ese ID en tu taller."));
        } else if(solicitud.mecanicoId()!=null) throw new DatosInvalidosException("Solo el rol MECANICO puede vincularse a un mecánico.");
        usuario.setMecanicoId(solicitud.mecanicoId());
        var datos = solicitud.datosPersonales();
        if (datos != null) {
            if (solicitud.rol() != Rol.ADMIN) throw new DatosInvalidosException("Los datos personales de esta alta corresponden al administrador.");
            usuario.completarDatosPersonales(datos.nombre(), datos.apellido(), datos.telefono(), datos.fechaInicio());
        }
        usuario.setTipoUsuarioId(solicitud.rol().id()); usuario.setActivo(true);
        usuario.setPasswordHash(passwords.encode(solicitud.password()));
        return UsuariosDatos.Respuesta.desde(usuarios.save(usuario));
    }
    @Transactional
    public UsuariosDatos.Respuesta editar(long id, UsuariosDatos.Edicion solicitud) {
        long taller = sesion.tallerId();
        talleres.findLockedById(taller).orElseThrow();
        Usuario cuenta = usuarios.findByIdAndTallerId(id, taller)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el usuario solicitado."));
        Mecanico mecanico = cuenta.getMecanicoId() == null ? null
                : mecanicos.findLockedByIdAndTallerId(cuenta.getMecanicoId(), taller).orElseThrow();
        Usuario usuario = usuarios.findLockedById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe el usuario solicitado."));
        String email = AuthService.normalizarEmail(solicitud.email());
        if (usuarios.findByEmail(email).filter(otro -> !otro.getId().equals(usuario.getId())).isPresent()) {
            throw new DatosInvalidosException("El correo ya está registrado.");
        }

        var datos = solicitud.datosPersonales();
        boolean administrador = usuario.getTipoUsuarioId() == Rol.ADMIN.id();
        if (datos == null && (administrador || mecanico != null)) {
            throw new DatosInvalidosException("Completá los datos personales.");
        }
        if (datos != null && mecanico != null) {
            mecanico.setNombre(datos.nombre());
            mecanico.setApellido(datos.apellido());
            mecanico.setTelefono(datos.telefono());
            mecanico.setFechaInicio(datos.fechaInicio());
            mecanicos.save(mecanico);
        } else if (datos != null && administrador) {
            usuario.completarDatosPersonales(datos.nombre(), datos.apellido(), datos.telefono(), datos.fechaInicio());
        }
        usuario.setEmail(email);
        return UsuariosDatos.Respuesta.desde(usuarios.save(usuario));
    }

    @Transactional public UsuariosDatos.Respuesta cambiarEstado(long id, boolean activo) {
        long taller=sesion.tallerId();
        // Serializamos las bajas de administradores para que siempre quede al menos uno activo.
        talleres.findLockedById(taller).orElseThrow();
        Usuario usuario=usuarios.findByIdAndTallerId(id,taller)
            .orElseThrow(()->new RecursoNoEncontradoException("No existe el usuario solicitado."));
        if (!activo) {
            if (!sesion.usuario().getDueno()) {
                throw new PermisoDenegadoException("Solo el dueño del taller puede dar de baja al personal.");
            }
            if (usuario.getDueno()) {
                throw new DatosInvalidosException("El dueño del taller no se puede dar de baja.");
            }
            if(usuario.getActivo() && usuario.getTipoUsuarioId()==Rol.ADMIN.id()
                    && usuarios.countByTallerIdAndTipoUsuarioIdAndActivoTrue(taller,Rol.ADMIN.id())<=1) {
                throw new DatosInvalidosException("El taller debe conservar al menos un administrador activo.");
            }
        }
        if(activo && usuario.getMecanicoId()!=null) {
            mecanicos.findLockedByIdAndTallerId(usuario.getMecanicoId(),taller).filter(Mecanico::getActivo)
                .orElseThrow(()->new DatosInvalidosException("Primero activá al mecánico vinculado."));
        }
        if(usuario.getActivo()!=activo) {
            usuario.setActivo(activo); usuario.revocarTokens();
            usuarios.save(usuario);
        }
        return UsuariosDatos.Respuesta.desde(usuario);
    }
}
