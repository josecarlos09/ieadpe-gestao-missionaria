package Api.Missoes.services.impl;

import Api.Missoes.configs.security.SessoesEncerradas;
import Api.Missoes.configs.security.TokenJwt;
import Api.Missoes.configs.security.UsuarioDetailsImpl;
import Api.Missoes.dtos.NovaSenhaRecordDto;
import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.dtos.StatusUsuarioRecordDto;
import Api.Missoes.dtos.UsuarioRecordDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.DuplicidadeException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.PermissaoNegadaException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.exceptions.VersaoDesatualizadaException;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.UsuarioService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class UsuarioServiceImpl implements UsuarioService {

    static final String ENTIDADE = "USUARIO";
    static final String MSG_LOGIN_DUPLICADO = "Já existe um usuário com este login.";
    static final String MSG_PROPRIO_PERFIL = "Você não pode alterar o próprio perfil ou situação.";
    static final String MSG_ULTIMO_ADMIN = "O sistema precisa de pelo menos um ADMIN ativo.";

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

    @Override
    @Transactional(readOnly = true)
    public Page<UsuarioModel> listar(Specification<UsuarioModel> filtro, Pageable pageable) {
        return repositorio.findAll(filtro, pageable);
    }

    @Override
    @Transactional
    public UsuarioModel criar(UsuarioRecordDto dto) {
        String login = normalizarLogin(dto.login());
        if (repositorio.existsByLoginIgnoreCase(login)) {
            throw new DuplicidadeException("login", MSG_LOGIN_DUPLICADO);
        }
        UsuarioModel usuario = new UsuarioModel();
        aplicarDados(usuario, login, dto);
        usuario.setPerfil(dto.perfil());
        usuario.setStatus(StatusUsuario.ATIVO);
        usuario.setSenha(passwordEncoder.encode(dto.senha()));
        usuario = repositorio.saveAndFlush(usuario);
        auditoria.registrar(OperacaoAuditoria.USUARIO_CRIADO, ENTIDADE, usuario.getUsuarioId(), null, retrato(usuario));
        return usuario;
    }

    @Override
    @Transactional
    public UsuarioModel atualizar(UUID usuarioId, long versaoEsperada, UsuarioRecordDto dto) {
        UsuarioModel usuario = buscarPorId(usuarioId);
        if (usuario.getVersao() != versaoEsperada) {
            throw new VersaoDesatualizadaException("usuário", versaoEsperada, usuario.getVersao());
        }
        Map<String, Object> antes = retrato(usuario);
        boolean mudouPerfil = usuario.getPerfil() != dto.perfil();
        if (mudouPerfil) {
            impedirAlteracaoDoProprio(usuarioId);
            if (usuario.getPerfil() == PerfilUsuario.ADMIN && usuario.ativo()) {
                garantirOutroAdminAtivo(usuarioId);
            }
        }
        String login = normalizarLogin(dto.login());
        if (!login.equalsIgnoreCase(usuario.getLogin()) && repositorio.existsByLoginIgnoreCase(login)) {
            throw new DuplicidadeException("login", MSG_LOGIN_DUPLICADO);
        }
        aplicarDados(usuario, login, dto);
        if (mudouPerfil) {
            usuario.setPerfil(dto.perfil());
            usuario.incrementarVersaoCredencial();
        }
        usuario = repositorio.saveAndFlush(usuario);
        auditoria.registrar(OperacaoAuditoria.USUARIO_ALTERADO, ENTIDADE, usuarioId, antes, retrato(usuario));
        return usuario;
    }

    @Override
    @Transactional
    public UsuarioModel alterarStatus(UUID usuarioId, StatusUsuarioRecordDto dto) {
        impedirAlteracaoDoProprio(usuarioId);
        UsuarioModel usuario = buscarPorId(usuarioId);
        if (usuario.getStatus() == dto.status()) {
            return usuario;
        }
        if (dto.status() == StatusUsuario.INATIVO && usuario.getPerfil() == PerfilUsuario.ADMIN) {
            garantirOutroAdminAtivo(usuarioId);
        }
        Map<String, Object> antes = retrato(usuario);
        usuario.setStatus(dto.status());
        usuario.incrementarVersaoCredencial();
        usuario = repositorio.saveAndFlush(usuario);
        auditoria.registrar(dto.status() == StatusUsuario.INATIVO
                        ? OperacaoAuditoria.USUARIO_INATIVADO : OperacaoAuditoria.USUARIO_REATIVADO,
                ENTIDADE, usuarioId, antes, retrato(usuario));
        return usuario;
    }

    @Override
    @Transactional
    public void redefinirSenha(UUID usuarioId, NovaSenhaRecordDto dto) {
        if (Objects.equals(usuarioId, idAutenticado())) {
            throw new PermissaoNegadaException("Para trocar a própria senha, use Minha conta.");
        }
        UsuarioModel usuario = buscarPorId(usuarioId);
        usuario.setSenha(passwordEncoder.encode(dto.novaSenha()));
        usuario.incrementarVersaoCredencial();
        repositorio.saveAndFlush(usuario);
        auditoria.registrar(OperacaoAuditoria.SENHA_REDEFINIDA, ENTIDADE, usuarioId, null, null);
    }

    private void impedirAlteracaoDoProprio(UUID usuarioId) {
        if (Objects.equals(usuarioId, idAutenticado())) {
            throw new PermissaoNegadaException(MSG_PROPRIO_PERFIL);
        }
    }

    /**
     * Trava os ADMIN ativos (SELECT ... FOR UPDATE) e confere se resta outro além do alvo. Duas operações simultâneas
     * esperam uma pela outra: a segunda já enxerga o resultado da primeira.
     */
    private void garantirOutroAdminAtivo(UUID alvo) {
        boolean haOutro = repositorio.travarAdminsAtivos().stream()
                .anyMatch(admin -> !admin.getUsuarioId().equals(alvo));
        if (!haOutro) {
            throw new ConflitoEstadoException(MSG_ULTIMO_ADMIN);
        }
    }

    private static void aplicarDados(UsuarioModel usuario, String login, UsuarioRecordDto dto) {
        usuario.setLogin(login);
        usuario.setNome(dto.nome().strip());
        usuario.setEmail(dto.email() == null || dto.email().isBlank() ? null : dto.email().strip().toLowerCase(Locale.ROOT));
    }

    static String normalizarLogin(String login) {
        return login == null ? "" : login.strip();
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
