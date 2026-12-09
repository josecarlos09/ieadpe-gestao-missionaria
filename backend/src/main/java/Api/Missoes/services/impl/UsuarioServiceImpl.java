package Api.Missoes.services.impl;

import Api.Missoes.configs.security.SessoesEncerradas;
import Api.Missoes.configs.security.TokenJwt;
import Api.Missoes.configs.security.UsuarioDetailsImpl;
import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.UsuarioService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class UsuarioServiceImpl implements UsuarioService {

    static final String ENTIDADE = "USUARIO";

    private final UsuarioRepository repositorio;
    private final PasswordEncoder passwordEncoder;
    private final AuditoriaService auditoria;
    private final SessoesEncerradas sessoesEncerradas;

    public UsuarioServiceImpl(UsuarioRepository repositorio, PasswordEncoder passwordEncoder,
                              AuditoriaService auditoria, SessoesEncerradas sessoesEncerradas) {
        this.repositorio = repositorio;
        this.passwordEncoder = passwordEncoder;
        this.auditoria = auditoria;
        this.sessoesEncerradas = sessoesEncerradas;
    }

    @Override
    @Transactional(readOnly = true)
    public UsuarioModel buscarPorId(UUID usuarioId) {
        return repositorio.findById(usuarioId)
                .orElseThrow(() -> new NotFoundException("Usuário não encontrado."));
    }

    @Override
    @Transactional(readOnly = true)
    public UsuarioModel buscarAutenticado() {
        return buscarPorId(idAutenticado());
    }

    @Override
    @Transactional
    public void alterarPropriaSenha(SenhaRecordDto dto) {
        UsuarioModel usuario = buscarPorId(idAutenticado());
        if (!passwordEncoder.matches(dto.senhaAtual(), usuario.getSenha())) {
            throw new RegraNegocioException("A senha atual não confere.");
        }
        usuario.setSenha(passwordEncoder.encode(dto.novaSenha()));
        usuario.incrementarVersaoCredencial();
        repositorio.save(usuario);
        auditoria.registrar(OperacaoAuditoria.SENHA_ALTERADA, ENTIDADE, usuario.getUsuarioId(), null, null);
    }

    @Override
    @Transactional
    public void encerrarSessao(TokenJwt.IdentidadeToken identidade) {
        UsuarioModel usuario = buscarPorId(idAutenticado());
        if (identidade != null && identidade.sessaoId() != null && identidade.expiraEm() != null) {
            sessoesEncerradas.encerrar(identidade.sessaoId(), usuario.getUsuarioId(), identidade.expiraEm());
        } else {
            // Token sem identificador de sessão: por segurança, encerra todas as sessões do usuário.
            usuario.incrementarVersaoCredencial();
            repositorio.save(usuario);
        }
        auditoria.registrar(OperacaoAuditoria.LOGOUT, ENTIDADE, usuario.getUsuarioId(), null, null);
    }

    /** Estado do usuário gravado na auditoria: nunca contém a senha. */
    static Map<String, Object> retrato(UsuarioModel u) {
        Map<String, Object> estado = new LinkedHashMap<>();
        estado.put("login", u.getLogin());
        estado.put("nome", u.getNome());
        estado.put("email", u.getEmail());
        estado.put("perfil", u.getPerfil());
        estado.put("status", u.getStatus());
        return estado;
    }

    static UUID idAutenticado() {
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao != null && autenticacao.getPrincipal() instanceof UsuarioDetailsImpl usuario) {
            return usuario.getUsuarioId();
        }
        throw new NotFoundException("Usuário autenticado não encontrado.");
    }
}
